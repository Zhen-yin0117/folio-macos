// Read the same text layer used by search. Only local macOS voices are eligible.
import { readPage, plain } from './text.js';
const $ = id => document.getElementById(id);
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const rates = [0.75, 1, 1.25, 1.5, 2];

export function sentences(raw) {
  const text = plain(raw.normalize('NFKC').replace(/^\s*\d+\s*(?:\n|$)/,'').replace(/\n\s*\d+\s*$/,''))
    .replace(/(?<=\p{Script=Han}) +(?=\p{Script=Han})/gu,'');
  if (!/[\p{L}\p{N}]/u.test(text)) return [];
  return Array.from(new Intl.Segmenter('zh',{granularity:'sentence'}).segment(text))
    .flatMap(x => x.segment.match(/.{1,160}(?:\s+|$)|.{1,160}/gu) || [])
    .map(s => s.trim()).filter(Boolean);
}

export class Narrator {
  constructor(app) {
    this.app = app;
    this.r = app.reader;
    this.engine = window.speechSynthesis;
    this.rev = 0;
    $('read-player').addEventListener('keydown',e=>e.stopPropagation());
    this.rate = Number(localStorage.getItem('listen.rate')) || 1;
    if (!rates.includes(this.rate)) this.rate = 1;
    this.engine?.getVoices();
    $('rb-read').onclick = () => this.active ? this.stop() : this.start();
    $('read-stop').onclick = () => this.stop();
    $('read-pause').onclick = () => this.toggle();
    $('read-prev').onclick = () => this.move(-1);
    $('read-next').onclick = () => this.move(1);
    $('read-rate').onclick = () => {
      this.rate = rates[(rates.indexOf(this.rate)+1)%rates.length];
      localStorage.setItem('listen.rate',String(this.rate));
      this.restart();
    };
    $('read-voice').onchange = () => {
      localStorage.setItem('listen.voice',$('read-voice').value);
      this.restart();
    };
    $('listen').addEventListener('play',()=>this.stop());
  }

  async start() {
    const r = this.r;
    if (r.phase !== 'reading') return this.app.ui.toast('请等书页展开后再听书');
    if (!this.engine) return this.app.ui.toast('这台设备暂时无法朗读');
    this.active = true;
    this.paused = false;
    this.key = 'listen.book.' + r.meta.id;
    this.voices = [];
    this.page = r.pageHere();
    this.index = 0;
    this.lines = [];
    const saved = (localStorage.getItem(this.key)||'').split(',').map(Number);
    if (saved[0] && this.visible(saved[0])) {
      this.page = saved[0];
      this.index = saved[1] || 0;
    }
    $('listen').pause();
    if (!$('listening').hidden) $('end-listen').click();
    $('read-player').hidden = false;
    $('rb-read').setAttribute('aria-pressed','true');
    this.paint();
    const rev = ++this.rev;
    for (let i=0; i<30 && rev===this.rev; i++) {
      this.voices = this.engine.getVoices().filter(v => v.localService);
      if (this.voices.length) break;
      await sleep(100);
    }
    if (rev!==this.rev) return;
    if (!this.voices.length) return this.stop('请在 macOS 辅助功能中下载朗读声音');
    const select = $('read-voice');
    select.replaceChildren(new Option('自动选声',''), ...this.voices.map(v => new Option(v.name,v.voiceURI)));
    select.value = localStorage.getItem('listen.voice') || '';
    if (select.selectedIndex < 0) select.selectedIndex = 0;
    this.restart();
  }

  visible(n) {
    const r = this.r;
    if (r.solo) return r.pageHere()===n;
    const { left, right } = r.spreadPages();
    return left===n || right===n || (!left && !right && n===r.d.pages);
  }

  // A manual page turn repositions narration. Wait for a leaf to land.
  sync() {
    if (!this.active || this.turning || this.r.flights.length || this.r.fan) return;
    if (!this.visible(this.page) && this.r.phase==='reading') {
      this.page = this.r.pageHere();
      this.index = 0;
      this.lines = [];
      this.restart();
    }
  }

  paint() {
    $('read-pause').textContent = this.paused ? '继续' : '暂停';
    $('read-rate').textContent = this.rate + '×';
    $('read-position').textContent = '第 ' + this.r.pageName(this.page) + ' 页';
    $('read-line').textContent = this.lines[this.index] || '正在读取书页…';
    $('read-prev').disabled = !this.index;
    $('read-next').disabled = !this.lines.length;
    $('read-meter').style.width = (100*(this.index+1)/Math.max(1,this.lines.length))+'%';
  }

  toggle() {
    this.paused = !this.paused;
    if (this.paused && this.utterance) this.engine.pause();
    else if (this.utterance) this.engine.resume();
    else if (!this.paused && this.lines.length) this.restart();
    this.paint();
  }

  move(by) {
    if (!this.lines.length) return;
    this.index = Math.max(0,this.index+by);
    this.restart();
  }

  restart() {
    if (!this.active || !this.voices?.length || this.turning) return;
    const rev = ++this.rev;
    this.turning = false;
    this.utterance = null;
    this.engine.cancel();
    if (this.engine.paused) this.engine.resume();
    this.play(rev).catch(() => {
      if (rev===this.rev) this.stop('无法朗读这一页，请检查文本或切换声音');
    });
  }

  async play(rev) {
    const r = this.r;
    let blanks = 0;
    while (this.rev===rev) {
      if (!this.lines.length) {
        this.paint();
        for (let i=0; i<100 && !r.doc && this.rev===rev; i++) await sleep(80);
        if (this.rev!==rev) return;
        const raw = r.text.pages?.[this.page-1] ?? (await readPage(r.doc,this.page)).str;
        if (this.rev!==rev) return;
        this.lines = sentences(raw);
        if (this.index>=this.lines.length) this.index=0;
      }
      if (this.index<this.lines.length) break;
      if (!this.lines.length && ++blanks>=4) return this.stop('连续多页没有可朗读的文字，扫描件需要先做文字识别');
      if (this.page>=r.d.pages) {
        localStorage.removeItem(this.key);
        return this.stop(blanks?'没有可朗读的文字':'本书已读完');
      }
      this.lines=[];
      this.index=0;
      this.page++;
      if (!this.visible(this.page)) {
        this.turning=true;
        r.next();
        for (let i=0;i<80 && rev===this.rev && (!this.visible(this.page)||r.flights.length||r.fan);i++) await sleep(50);
        if (rev!==this.rev) return;
        this.turning=false;
        if (!this.visible(this.page)) return this.stop('翻页已中断，请从当前页重新朗读');
      }
    }
    if (rev!==this.rev) return;
    this.paint();
    localStorage.setItem(this.key,[this.page,this.index].join(','));
    if (this.paused) return;
    const line = this.lines[this.index];
    const zh = /\p{Script=Han}/u.test(line);
    const voice = this.voices.find(v=>v.voiceURI===$('read-voice').value)
      || this.voices.find(v=>v.lang===(zh?'zh-CN':'en-US') && /婷婷|Tingting|Samantha/i.test(v.name))
      || this.voices.find(v=>v.lang===(zh?'zh-CN':'en-US'))
      || this.voices.find(v=>v.lang.startsWith(zh?'zh':'en'));
    if (!voice) return this.stop('请在 macOS 辅助功能中添加对应语言的声音');
    const utterance = this.utterance = new SpeechSynthesisUtterance(line);
    utterance.voice = voice;
    utterance.lang = voice.lang;
    utterance.rate = this.rate;
    utterance.onend = () => {
      if (rev!==this.rev) return;
      this.utterance=null;
      this.index++;
      this.play(rev).catch(()=>{if(rev===this.rev)this.stop('无法读取下一页')});
    };
    utterance.onerror = () => {if(rev===this.rev)this.stop('朗读中断，请检查系统声音')};
    this.engine.speak(utterance);
  }

  stop(message) {
    if (!this.active) return;
    this.active=this.turning=false;
    this.rev++;
    this.utterance=null;
    this.engine.cancel();
    if (this.engine.paused) this.engine.resume();
    $('read-player').hidden=true;
    $('rb-read').setAttribute('aria-pressed','false');
    if (message) this.app.ui.toast(message);
  }
}
