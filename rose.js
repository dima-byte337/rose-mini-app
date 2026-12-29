import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.161.0/build/three.module.js';

const tg = window.Telegram?.WebApp;
tg?.ready();
tg?.expand();
tg?.setHeaderColor?.('#050308');
tg?.setBackgroundColor?.('#050308');

const mount = document.getElementById('roseMount');

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(36, innerWidth / innerHeight, 0.1, 100);
camera.position.set(0, 0.15, 9.3);
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
mount.appendChild(renderer.domElement);

const roseRoot = new THREE.Group();
scene.add(roseRoot);
roseRoot.position.y = 0.62;

// Soft ambient points behind the flower.
const dustCount = 520;
const dustGeo = new THREE.BufferGeometry();
const dustPos = new Float32Array(dustCount * 3);
for (let i=0;i<dustCount;i++) {
  const r = 2.2 + Math.random()*4.2, a = Math.random()*Math.PI*2;
  dustPos[i*3] = Math.cos(a)*r;
  dustPos[i*3+1] = (Math.random()-.5)*6.5;
  dustPos[i*3+2] = (Math.random()-.5)*2.5-1.5;
}
dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos,3));
const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({color:0xff72bd,size:0.018,transparent:true,opacity:.38,depthWrite:false}));
scene.add(dust);

// Each petal is a curved, tapered surface sampled into tiny character-like particles.
const palettes = [0xff168c, 0xff4ba9, 0xff91ca, 0xffc7e4, 0xf7e4f0, 0xb90d69];
// The reference rose is built from repeated words, not ordinary ASCII dots.
// Each tiny luminous tile carries the user's phrase.
const glyphs = ['Я ТЕБЯ\nЛЮБЛЮ♥','Я ТЕБЯ\nЛЮБЛЮ♥','Я ТЕБЯ\nЛЮБЛЮ♥','Я ТЕБЯ\nЛЮБЛЮ♥'];
const glyphTextures = glyphs.map((g, idx) => {
  const c = document.createElement('canvas'); c.width=128; c.height=128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0,0,128,128);
  ctx.textAlign='center'; ctx.textBaseline='middle';
  ctx.font = 'bold 24px monospace';
  ctx.shadowBlur = 8;
  ctx.shadowColor = idx%2 ? '#ff3d9d' : '#ffffff';
  ctx.fillStyle = '#ffffff'; ctx.fillText('Я ТЕБЯ',64,49);
  ctx.fillStyle = idx%2 ? '#ff79bd' : '#ffd9ed'; ctx.fillText('ЛЮБЛЮ♥',64,79);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace=THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter; tex.magFilter = THREE.LinearFilter;
  return tex;
});
const buckets = glyphs.map(()=>({positions:[], starts:[], colors:[], sizes:[]}));

function addParticle(x,y,z,color,size,glyphIndex) {
  const b=buckets[glyphIndex];
  b.positions.push(x,y,z);
  // Begin as a loose cloud around the final flower, then converge into the petals.
  const a=Math.random()*Math.PI*2, r=2.3+Math.random()*2.2;
  b.starts.push(Math.cos(a)*r, (Math.random()-.5)*4.8, (Math.random()-.5)*3.2);
  const col=new THREE.Color(color); b.colors.push(col.r,col.g,col.b);
  b.sizes.push(size);
}

function petalPoint(u,v, layer, petalIndex, petalCount) {
  // u spans the petal width; v runs from its base to its curled tip.
  const width = (0.46 + 0.13*Math.sin(Math.PI*v)) * (1 - 0.23*v);
  const x = (u-.5)*2*width;
  const y = v*1.48;
  const bowl = 0.25*(u-.5)*(u-.5) + 0.20*Math.sin(Math.PI*v);
  const curl = 0.20*Math.pow(v,3) + 0.08*Math.sin(u*Math.PI*2+layer);
  const localZ = bowl + curl;
  const angle = (petalIndex/petalCount)*Math.PI*2 + layer*0.47;
  const radius = layer===0 ? 0.08 : layer===1 ? 0.42 : 0.72;
  const tilt = layer===0 ? 0.20 : layer===1 ? 0.36 : 0.54;
  const px = x*Math.cos(angle) - (y*tilt)*Math.sin(angle) + radius*Math.cos(angle);
  const py = x*Math.sin(angle) + (y*tilt)*Math.cos(angle) + radius*Math.sin(angle) + 0.10;
  const pz = localZ + (layer===0?0.34:layer===1?0.03:-0.28) - 0.14*Math.abs(u-.5);
  return [px,py,pz];
}

// Three overlapping petal rings create a recognisable layered rose silhouette.
const layers = [
  {count:5, rows:27, cols:30, scale:0.70},
  {count:7, rows:25, cols:29, scale:0.91},
  {count:9, rows:22, cols:27, scale:1.08},
];
for (let layer=0; layer<layers.length; layer++) {
  const cfg=layers[layer];
  for(let p=0;p<cfg.count;p++) {
    for(let iy=0;iy<cfg.rows;iy++) for(let ix=0;ix<cfg.cols;ix++) {
      const u=(ix+(Math.random()-.5)*.62)/(cfg.cols-1);
      const v=(iy+(Math.random()-.5)*.62)/(cfg.rows-1);
      if(u<0||u>1||v<0||v>1) continue;
      const [x0,y0,z0]=petalPoint(u,v,layer,p,cfg.count);
      const x=x0*cfg.scale, y=y0*cfg.scale, z=z0*cfg.scale;
      const edge=Math.abs(u-.5)*2;
      const pick = Math.random();
      let color;
      if(edge>.78 && pick<.55) color=0xffcce7;
      else if(pick<.48) color=palettes[(layer+Math.floor(Math.random()*2))%3];
      else if(pick<.80) color=palettes[2+Math.floor(Math.random()*3)];
      else color=palettes[0];
      const size=(0.105+Math.random()*.055)*(0.85+0.25*(1-edge));
      const glyphIndex=Math.floor(Math.random()*glyphs.length);
      addParticle(x,y,z,color,size,glyphIndex);
    }
  }
}

// Tight spiral at the heart of the flower.
for(let i=0;i<950;i++) {
  const t=i/950*Math.PI*8, r=.035+.012*t;
  const x=Math.cos(t)*r, y=Math.sin(t)*r+.30, z=.58+.025*Math.sin(t*2);
  addParticle(x,y,z, i%5===0?0xffd5ec:0xff3d9d, .12+Math.random()*.045, Math.floor(Math.random()*glyphs.length));
}

const materials=[];
for(let gi=0;gi<buckets.length;gi++) {
  const b=buckets[gi];
  if(!b.positions.length) continue;
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(b.positions,3));
  geo.setAttribute('aStart',new THREE.Float32BufferAttribute(b.starts,3));
  geo.setAttribute('aColor',new THREE.Float32BufferAttribute(b.colors,3));
  geo.setAttribute('aSize',new THREE.Float32BufferAttribute(b.sizes,1));
  const mat=new THREE.ShaderMaterial({
    uniforms:{uProgress:{value:0},uTime:{value:0},uGlyph:{value:glyphTextures[gi]}},
    vertexShader:`
      attribute vec3 aStart; attribute vec3 aColor; attribute float aSize;
      uniform float uProgress; uniform float uTime;
      varying vec3 vColor; varying float vAlpha;
      void main(){
        float p=smoothstep(0.0,1.0,uProgress);
        vec3 pos=mix(aStart,position,p);
        pos += vec3(0.0, sin(uTime*1.2 + position.x*2.0)*0.012*p, 0.0);
        vec4 mv=modelViewMatrix*vec4(pos,1.0);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp(aSize*(560.0/-mv.z),2.0,28.0);
        vColor=aColor; vAlpha=smoothstep(0.0,.12,uProgress);
      }`,
    fragmentShader:`
      uniform sampler2D uGlyph; varying vec3 vColor; varying float vAlpha;
      void main(){ vec4 tex=texture2D(uGlyph,gl_PointCoord); if(tex.a<.12) discard;
        float glow=0.88+0.12*sin(gl_FragCoord.x*.035+gl_FragCoord.y*.025);
        gl_FragColor=vec4(vColor*glow,tex.a*vAlpha);
      }`,
    transparent:true, depthWrite:false, blending:THREE.AdditiveBlending
  });
  materials.push(mat);
  roseRoot.add(new THREE.Points(geo,mat));
}

// A faint halo gives the same dark, luminous atmosphere as the reference.
const halo = new THREE.Mesh(new THREE.SphereGeometry(1.45,32,32), new THREE.MeshBasicMaterial({color:0xc20a72,transparent:true,opacity:.045,side:THREE.BackSide}));
halo.scale.set(1.15,1.0,.5); roseRoot.add(halo);

const startTime=performance.now();
function animate(now){
  requestAnimationFrame(animate);
  const t=(now-startTime)/1000;
  // The flower assembles from scattered text particles, then keeps turning.
  const progress=Math.min(1,t/4.0);
  materials.forEach(m=>{m.uniforms.uProgress.value=progress; m.uniforms.uTime.value=t;});
  roseRoot.rotation.y = Math.sin(t*.22)*.28 + t*.075;
  roseRoot.rotation.x = Math.sin(t*.31)*.075;
  const scale=.94+Math.min(t/4.0,1)*.07+Math.sin(t*1.1)*.012;
  roseRoot.scale.setScalar(scale);
  dust.rotation.y=t*.012;
  renderer.render(scene,camera);
}
requestAnimationFrame(animate);

function resize(){
  camera.aspect=innerWidth/innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth,innerHeight); renderer.setPixelRatio(Math.min(devicePixelRatio,2));
}
addEventListener('resize',resize);
