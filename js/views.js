// A layer behind the original light/shadow passes. Keep at most two GPU images.
import * as THREE from 'three';
const $ = id => document.getElementById(id);
const keys = 'Nomad_1 Nomad_2 Nomad_3 OoE Science GT SP POTA Stubborn TBS Dream BTG Ham MoE PoP WIP PCA TSE Boom EP FC Revolt HGH'.split(' ');
const names = '暮色山谷 霞光 雪峰 雪中林地 海岸 秋原 紫藤 河湾 静湖 峡谷 云海 林光 石壁 远山 山涧 牧野 林径 冬晨 晚钟 树荫 星球 风暴 睡莲'.split(' ');
const memory = key => 'folio.view.' + key;
const read = (key, fallback) => localStorage.getItem(memory(key)) ?? fallback;
const save = (key, value) => localStorage.setItem(memory(key), value);
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const off = 'plain';
const url = key => 'assets/views/' + key + '.jpg';

export class Views {
  constructor(app) {
    this.app = app;
    this.mouse = new THREE.Vector2();
    this.u = {
      first:{value:null}, second:{value:null}, blend:{value:1}, aspect:{value:1},
      shift:{value:new THREE.Vector2()}, haze:{value:0}, page:{value:0},
      base:{value:new THREE.Color()}, evening:{value:1}, shade:{value:0},
    };
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2,2), new THREE.ShaderMaterial({
      uniforms:this.u, depthWrite:false, depthTest:false,
      vertexShader:'varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:`
      varying vec2 v;
      uniform sampler2D first,second;
      uniform vec2 shift;
      uniform float blend,aspect,haze,page,evening,shade;
      uniform vec3 base;
      vec3 photo(sampler2D tex,float slide){
        vec2 sz=vec2(textureSize(tex,0));
        if(sz.x<2.) return base;
        float a=aspect*sz.y/sz.x;
        vec2 uv=(v-.5)*min(vec2(a,1./a),vec2(1.))*.94+.5+shift+vec2(slide,0.);
        vec3 c=texture2D(tex,uv).rgb;
        float edge=smoothstep(.25,.76,length(v-.5));
        c*=1.-edge*.19;
        c=mix(c,base,.11+haze*.56+page*.20);
        c=mix(c,base,smoothstep(.70,1.,v.y)*.78);
        return c*mix(.68,1.,evening)*(1.-shade*.45);
      }
      void main(){
        float f=smoothstep(0.,1.,blend);
        vec3 c=photo(second,.015*(1.-f));
        if(f<1.) c=mix(photo(first,-.015*f),c,f);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`
    }));
    this.mesh.frustumCulled=false;
    this.mesh.renderOrder=-20;
    this.mesh.visible=false;
    app.scene.add(this.mesh);
    this.active=off;
    this.token=0;
    this.spin=0;this.pitch=0;this.yaw=0;this.lift=0;
    this.bind();
  }

  async init() {
    this.images = [];
    try {
      const manifest = await (await fetch('assets/scenes.json')).json();
      this.images = keys.filter(k => manifest.includes(k));
    } catch {}
    try {
      const file=await (await caches.open('local-landscape')).match('https://folio.invalid/my-landscape');
      if(file)this.custom=URL.createObjectURL(await file.blob());
    } catch {}
    this.gallery();
    this.auto=read('auto','0')==='1';
    $('view-auto').checked=this.auto;
    const last=read('key',this.images[0]||off);
    await this.select(this.auto?this.forBook():last,false);
  }

  gallery() {
    const options=[off,...this.images];
    if(this.custom)options.push('custom');
    this.options=options;
    $('views').replaceChildren(...options.map(k=>{
      const b=document.createElement('button');
      b.type='button';b.dataset.view=k;
      b.title=b.textContent=this.title(k);
      if(k!==off)b.style.backgroundImage='linear-gradient(transparent 24%,#15100cc9),url("'+(k==='custom'?this.custom:'assets/previews/'+k+'.jpg')+'")';
      b.onclick=()=>this.select(k);
      return b;
    }));
  }

  title(k){return k===off?'纯色':k==='custom'?'我的图片':names[keys.indexOf(k)]}
  forBook(){
    const m=this.app.currentMeta();
    if(!m||!this.images.length)return this.images[0]||off;
    let hash=0;
    for(const c of m.id)hash=(hash*31+c.charCodeAt(0))>>>0;
    return this.images[hash%this.images.length];
  }
  async select(key,manual=true) {
    if(!this.options?.includes(key))key=off;
    if(manual){
      this.auto=$('view-auto').checked=false;
      save('auto','0');
    }
    const ticket=++this.token;
    if(key===this.active && key!=='custom' && this.center)return;
    let texture=null;
    if(key!==off){
      try{
        texture=await new THREE.TextureLoader().loadAsync(key==='custom'?this.custom:url(key));
        texture.colorSpace=THREE.SRGBColorSpace;
      }catch{if(ticket===this.token)this.app.ui.toast('背景载入失败，请换一张图片');return}
    }
    if(ticket!==this.token){texture?.dispose();return}
    const u=this.u;
    u.first.value?.dispose();
    u.first.value=u.second.value;
    u.second.value=texture;
    u.blend.value=reduce.matches?1:0;
    this.active=key;
    if(!this.auto)save('key',key);
    $('view-title').textContent=this.title(key);
    const list=$('views');
    for(const b of list.children){
      b.setAttribute('aria-pressed',String(b.dataset.view===key));
      if(b.dataset.view===key)this.center=()=>{list.scrollLeft=b.offsetLeft-(list.clientWidth-b.offsetWidth)/2};
    }
    this.center?.();
    this.app.invalidate();
  }
  step(n) {
    if(!this.options)return;
    const i=this.options.indexOf(this.active),len=this.options.length;
    return this.select(this.options[(i+n+len)%len]);
  }

  bind(){
    const app=this.app;
    new ResizeObserver(()=>this.center?.()).observe($('views'));
    $('view-back').onclick=()=>this.step(-1);
    $('view-next').onclick=()=>this.step(1);
    $('view-auto').onchange=e=>{
      this.auto=e.target.checked;save('auto',this.auto?'1':'0');
      if(this.auto)this.select(this.forBook(),false);else save('key',this.active);
    };
    $('view-haze').value=read('mist','12');
    $('view-haze').oninput=e=>{save('mist',e.target.value);app.invalidate()};
    $('view-file').onchange=async e=>{
      const file=e.target.files[0];e.target.value='';if(!file)return;
      try{
        const bitmap=await createImageBitmap(file);
        const canvas=document.createElement('canvas');
        const k=Math.min(1,4096/Math.max(bitmap.width,bitmap.height));
        canvas.width=Math.max(2,Math.round(k*bitmap.width));canvas.height=Math.max(2,Math.round(k*bitmap.height));
        canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();
        const blob=await new Promise(done=>canvas.toBlob(done,'image/jpeg',.94));
        if(!blob)throw Error();
        if(this.custom)URL.revokeObjectURL(this.custom);
        this.custom=URL.createObjectURL(blob);this.gallery();await this.select('custom');
        await (await caches.open('local-landscape')).put('https://folio.invalid/my-landscape',new Response(blob));
      }catch{app.ui.toast('图片无法读取或保存，请换用较小的 JPG 或 PNG')}
    };
    $('lp-wall').addEventListener('click',e=>{if(e.target.closest('[data-wall]'))this.select(off)});
    $('view-torch').onclick=()=>this.torch();
    $('view-spin').onclick=()=>this.inspect(!this.inside);
    $('view-reset').onclick=()=>this.inspect(false);
    $('view-open').onclick=()=>app.openSelected();
    $('view-turn').onclick=()=>{this.orbit={start:this.yaw,t:0};app.invalidate()};
    const c=app.canvas;
    c.addEventListener('pointerdown',e=>{
      if(!this.inside||app.reader.isOpen)return;
      e.stopImmediatePropagation();c.setPointerCapture(e.pointerId);
      this.orbit=null;this.spin=this.yaw;
      this.drag=[e.clientX,e.clientY,this.spin,this.tilt];
    },true);
    window.addEventListener('pointermove',e=>{
      if(this.drag)app.invalidate();
      if(e.target===c && !this.inside && !app.reader.isOpen && !app.ui.panelMode && !reduce.matches){
        this.mouse.set(e.clientX/innerWidth-.5,.5-e.clientY/innerHeight);
      }
      if(this.drag){
        const [x,y,a,b]=this.drag;
        this.spin=a+(e.clientX-x)*.012;
        this.tilt=THREE.MathUtils.clamp(b+(e.clientY-y)*.007,-.68,.68);
      }
      if(this.lit){
        $('torch').style.setProperty('--x',e.clientX+'px');
        $('torch').style.setProperty('--y',e.clientY+'px');
      }
    });
    for(const ev of ['pointerup','pointercancel','blur'])window.addEventListener(ev,()=>{this.drag=null});
    this.sound=new Audio('assets/leaf.ogg');
    $('view-sound').checked=read('sound','0')==='1';
    $('view-sound').onchange=e=>{
      save('sound',e.target.checked?'1':'0');
      if(e.target.checked)this.rustle();
      else this.sound.pause();
    };
    this.audioControls();
  }
  torch(){
    this.lit=!this.lit;
    $('torch').hidden=!this.lit;
    $('view-torch').setAttribute('aria-pressed',String(this.lit));
    this.app.ui.closePopovers();
    if(this.lit)this.app.ui.toast('移动鼠标照亮书页 · F 关闭',1600);
  }
  inspect(on){
    if(on&&(this.app.reader.isOpen||!this.app.currentMeta()))return this.app.ui.toast('请先在书架上选一本书');
    this.orbit=null;
    document.body.classList.toggle('inspecting',on);
    this.inside=on;this.drag=null;this.tilt=on?-.13:0;
    this.spin=on?.48:0;
    if(!on)this.yaw-=Math.round(this.yaw/(2*Math.PI))*2*Math.PI;
    $('inspect-tools').hidden=!on;
    this.app.canvas.style.cursor=on?'grab':'';
    this.app.ui.closePopovers();this.app.invalidate();
  }
  rustle(){
    if(!$('view-sound').checked||(!this.sound.paused&&this.sound.currentTime<.25))return;
    this.sound.currentTime=0;
    this.sound.volume=.5;
    this.sound.play().catch(()=>{});
  }
  audioControls(){
    const audio=$('listen');
    $('audio-file').onchange=e=>{
      const f=e.target.files[0];e.target.value='';if(!f)return;
      if(this.audioURL)URL.revokeObjectURL(this.audioURL);
      audio.src=this.audioURL=URL.createObjectURL(f);
      audio.title=f.name;$('listening').hidden=false;
      this.app.ui.closePopovers();
      audio.play().catch(()=>this.app.ui.toast('请检查音频格式并点击播放'));
    };
    $('end-listen').onclick=()=>{
      audio.pause();audio.removeAttribute('src');audio.load();
      URL.revokeObjectURL(this.audioURL);$('listening').hidden=true;
    };
  }
  update(dt){
    const u=this.u,app=this.app;
    const reading=app.reader.isOpen;
    if(reading&&this.inside)this.inspect(false);
    const k=1-Math.exp(-dt*(this.drag?22:9));
    const settle=(a,b)=>Math.abs(a-b)<.001?b:a+(b-a)*k;
    if(this.orbit){
      const o=this.orbit;
      o.t=Math.min(1,o.t+dt/2.2);
      this.yaw=this.spin=o.start+Math.PI*(1-Math.cos(Math.PI*o.t));
      if(o.t===1)this.orbit=null;
    }else this.yaw=settle(this.yaw,this.spin);
    this.pitch=settle(this.pitch,this.tilt||0);
    this.lift=settle(this.lift,this.inside?1:0);
    const moving=!!this.orbit||this.yaw!==this.spin||this.pitch!==(this.tilt||0)||this.lift!==(this.inside?1:0);
    const changing=u.blend.value<1;
    u.blend.value=Math.min(1,u.blend.value+dt*1.6);
    if(u.blend.value===1&&u.first.value){u.first.value.dispose();u.first.value=null}
    this.mesh.visible=!!(u.first.value||u.second.value);
    if(!this.mesh.visible)return moving||changing;
    u.aspect.value=innerWidth/innerHeight;
    u.base.value.copy(app.palette.bg);
    u.haze.value=Number($('view-haze').value)/100;
    u.page.value=settle(u.page.value,reading?1:0);
    u.shade.value=app.theme==='dark'?1:0;
    u.evening.value=app.palette.night?0:1;
    const x=reduce.matches?0:this.mouse.x*.024,y=reduce.matches?0:this.mouse.y*.024;
    u.shift.value.x=settle(u.shift.value.x,x);
    u.shift.value.y=settle(u.shift.value.y,y);
    return moving||changing||u.shift.value.x!==x||u.shift.value.y!==y||u.page.value!==(reading?1:0);
  }
}
