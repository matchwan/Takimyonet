/* ===== 3D MAÇ GÖRÜNÜMÜ =====
   Maç motorunun kaydettiği kareleri (LV.m.F) 3D stadyumda oynatır. Motoru, sonuçları ve lig verisini DEĞİŞTİRMEZ, yalnızca okur.
   three-paket.js (Three.js r160) önce yüklenmiş olmalı. index.html içindeki M3 nesnesi bu dosyayı ihtiyaç olunca yükler.
   Koordinat: motor x 0..105, y 0..68 → sahne X=x-52.5, Z=y-34. Kareler saniyede 10. */
(function(){
const T=window.THREE3,V=(x,y,z)=>new T.Vector3(x,y,z);
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),lerp=(a,b,u)=>a+(b-a)*u,ss=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)};
let seed=7;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};
const cv=document.createElement('div');cv.style.cssText='width:100%;height:100%';
const renderer=new T.WebGLRenderer({antialias:false,powerPreference:'high-performance'});
renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.08;renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
renderer.domElement.style.cssText='display:block;width:100%;height:100%';cv.append(renderer.domElement);
renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();API.dead=1});
const scene=new T.Scene();scene.fog=new T.FogExp2(0x0d1424,.0022);const camera=new T.PerspectiveCamera(40,1.6,.1,1500);
const U={rt:{value:0},home:{value:0},away:{value:0},wet:{value:0},snow:{value:0},conf:{value:-99},cA:{value:new T.Color()},cB:{value:new T.Color()},cx:{value:1}};
const FONT='800 %px "Bricolage Grotesque","DM Sans",sans-serif',font=(c,n)=>c.font=FONT.replace('%',n);
const tex=(w,h,f)=>{const c=document.createElement('canvas');c.width=w;c.height=h;const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;t.draw=g=>{g(c.getContext('2d'),w,h);t.needsUpdate=true};f&&t.draw(f);return t};
const envMap=(()=>{const s=new T.Scene();s.background=new T.Color(0x0a1220);const g=new T.Mesh(new T.PlaneGeometry(60,60),new T.MeshBasicMaterial({color:0x1d4a1c}));g.rotation.x=-Math.PI/2;g.position.y=-3;s.add(g);
 for(let i=0;i<8;i++){const m=new T.Mesh(new T.BoxGeometry(5,1.6,.3),new T.MeshBasicMaterial({color:new T.Color(9,9.5,10)})),a=i/8*6.283;m.position.set(Math.cos(a)*18,10,Math.sin(a)*18);m.lookAt(0,0,0);s.add(m)}
 const p=new T.PMREMGenerator(renderer),r=p.fromScene(s,.02).texture;p.dispose();return r})();
const std=(c,o={})=>new T.MeshStandardMaterial({color:c,roughness:.85,side:T.DoubleSide,...o});

/* ---------- ışık ---------- */
scene.add(new T.HemisphereLight(0xb4caff,0x3a5a34,.85));
const suns=[[-1,1],[1,-1],[1,1],[-1,-1]].map(([x,z],i)=>{const l=new T.DirectionalLight(i%2?0xfff4e2:0xe9f1ff,i?.75:1.25);l.userData.d=V(x*40,42,z*32);l.shadow.mapSize.set(i?1024:2048,i?1024:2048);
 l.shadow.camera.near=5;l.shadow.camera.far=140;l.shadow.bias=-.0006;l.shadow.normalBias=.03;l.shadow.radius=3;scene.add(l,l.target);return l});
let shHalf=0;function shadowSize(h){if(h===shHalf)return;shHalf=h;for(const l of suns){const c=l.shadow.camera;c.left=c.bottom=-h;c.right=c.top=h;c.updateProjectionMatrix()}}

/* ---------- saha ---------- */
const GLSL=`float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
uniform float snow;vec3 turf(vec2 p){float s=step(.5,fract(p.x/10.5));float k=step(.5,fract(p.y/11.333+.25));vec3 c=mix(vec3(.040,.150,.022),vec3(.072,.225,.036),s*.72+k*.28);
 float worn=smoothstep(7.,1.,length((vec2(50.5-abs(p.x),p.y))*vec2(1.,.7)))*.35;c=mix(c,vec3(.12,.13,.045),worn*vn(p*1.7));c=mix(c,vec3(.5,.55,.6),snow*(.35+.5*vn(p*.6)));return c*(.82+.36*vn(p*.45))*(.86+.28*vn(p*3.1));}`;
const pitchMat=new T.MeshStandardMaterial({roughness:.92,envMap,envMapIntensity:0});
pitchMat.onBeforeCompile=s=>{s.uniforms.wet=U.wet;s.uniforms.snow=U.snow;
 s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>','#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;');
 s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vW;uniform float wet;'+GLSL+`float ln(float d,float aa){float w=.06;return clamp((w+aa*.5-abs(d))/max(aa,.001),0.,1.)*min(1.,w*2./max(aa,.001)+.35);}`)
 .replace('#include <color_fragment>',`vec2 p=vW.xz,ap=abs(p);float aa=length(fwidth(p))*.75;vec3 g=turf(p);float far=smoothstep(.02,.12,aa);float n=vn(p*38.)*.6+vn(p*vec2(90.,60.))*.4;g*=mix(.45+1.1*n,1.,far);
 float L=0.;if(ap.x<53.&&ap.y<34.5){L=ln(max(ap.x-52.44,ap.y-33.94),aa);if(ap.y<34.)L=max(L,ln(p.x,aa));L=max(L,ln(length(p)-9.15,aa));L=max(L,step(length(p),.16));vec2 q=vec2(52.5-ap.x,ap.y);L=max(L,ln(max(q.x-16.5,q.y-20.16),aa));L=max(L,ln(max(q.x-5.5,q.y-9.16),aa));L=max(L,step(length(q-vec2(11.,0.)),.13));if(q.x>16.5)L=max(L,ln(length(q-vec2(11.,0.))-9.15,aa));L=max(L,ln(length(q-vec2(0.,34.))-1.,aa));}
 if(ap.x>57.5||ap.y>38.)g=vec3(.035,.04,.05)*(.8+.4*n);g=mix(g,vec3(.62,.66,.62)*(.7+.4*n),L*.93);diffuseColor.rgb=g*mix(1.,.72,wet);`)
 .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(.92,.34+.3*vn(vW.xz*.8),wet);')};
const pitch=new T.Mesh(new T.PlaneGeometry(150,110),pitchMat);pitch.rotation.x=-Math.PI/2;pitch.receiveShadow=true;scene.add(pitch);
/* çim yaprakları: yakın çekimlerde topun olduğu ceza sahasında */
const NB=60000,blades=(()=>{const g=new T.BufferGeometry(),p=[],h=[];for(let i=0;i<4;i++){const a=i*1.7,x=Math.cos(a)*.03,z=Math.sin(a)*.03,w=.0075,t=.035+.014*(i%2);p.push(x-w*Math.sin(a),0,z+w*Math.cos(a),x+w*Math.sin(a),0,z-w*Math.cos(a),x*1.7,t,z*1.7);h.push(0,0,1)}
 g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('aH',new T.Float32BufferAttribute(h,1));g.setAttribute('normal',new T.Float32BufferAttribute(p.map((_,i)=>i%3==1?1:0),3));
 const m=new T.MeshLambertMaterial({side:T.DoubleSide});m.onBeforeCompile=s=>{s.uniforms.snow=U.snow;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute float aH;varying vec3 vC;'+GLSL).replace('#include <begin_vertex>','#include <begin_vertex>\nvec2 wp=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xz;vC=turf(wp)*mix(.55,1.45,aH);transformed*=1.-smoothstep(9.,20.,distance(cameraPosition.xz,wp));');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vC;').replace('#include <color_fragment>','diffuseColor.rgb=vC;').replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nnormal=normalize(vNormal);')};
 const im=new T.InstancedMesh(g,m,NB),M=new T.Matrix4(),q=new T.Quaternion(),up=V(0,1,0);
 for(let i=0;i<NB;i++){const x=(rnd()-.5)*22,z=(rnd()-.5)*24,s=.7+rnd()*.7;M.compose(V(x,0,z),q.setFromAxisAngle(up,rnd()*6.28),V(s,s,s));im.setMatrixAt(i,M)}
 im.receiveShadow=true;im.frustumCulled=false;scene.add(im);return im})();

/* ---------- stadyum ---------- */
const HX=61,HZ=42,R=13;
function ring(u,d){const a=HX-R,b=HZ-R,r=R+d,c=Math.PI/2*r,Pm=4*a+4*b+4*c;let s=((u%1)+1)%1*Pm;const arc=(cx,cz,t)=>[cx+r*Math.cos(t),cz+r*Math.sin(t),Math.cos(t),Math.sin(t)];
 const sg=[[2*b,s=>[a+r,-b+s,1,0]],[c,s=>arc(a,b,s/r)],[2*a,s=>[a-s,b+r,0,1]],[c,s=>arc(-a,b,Math.PI/2+s/r)],[2*b,s=>[-a-r,b-s,-1,0]],[c,s=>arc(-a,-b,Math.PI+s/r)],[2*a,s=>[-a+s,-b-r,0,-1]],[c,s=>arc(a,-b,1.5*Math.PI+s/r)]];
 for(const[l,f]of sg){if(s<=l)return f(s);s-=l}return sg[0][1](0)}
const perim=d=>4*(HX-R)+4*(HZ-R)+2*Math.PI*(R+d);
function sweep(prof,mat,n=144){const p=[],A=[];for(let i=0;i<=n;i++)A.push(prof.map(([d,y])=>{const r=ring(i/n,d);return[r[0],y,r[1]]}));for(let i=0;i<n;i++)for(let j=0;j<prof.length-1;j++){const a=A[i][j],b=A[i][j+1],c=A[i+1][j+1],e=A[i+1][j];p.push(...a,...c,...b,...a,...e,...c)}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.computeVertexNormals();const m=new T.Mesh(g,mat);scene.add(m);return m}
const T1={d:1,y:1.5,n:16,dd:.86,dy:.48},T2={d:14.6,y:12.5,n:16,dd:.86,dy:.62},stairs=t=>{const p=[];for(let r=0;r<t.n;r++)p.push([t.d+r*t.dd,t.y+r*t.dy],[t.d+(r+1)*t.dd,t.y+r*t.dy]);return p};
const seatM=std(0x8a1c2e),rimM=std(0x8e1023,{emissive:0x5a0814,emissiveIntensity:.6}),glowM=new T.MeshBasicMaterial({color:new T.Color(2.4,.35,.5),side:T.DoubleSide}),whiteM=new T.MeshBasicMaterial({color:new T.Color(2.1,2.1,2.3),side:T.DoubleSide});
sweep([[0,0],[0,1.9],[.3,1.9],[.3,1.5],[1,1.5]],std(0x2a303c));sweep(stairs(T1),seatM);sweep(stairs(T2),seatM);sweep([[14.94,8.9],[17,9.6],[17,12],[14.3,12]],std(0x151a24));sweep([[14.25,11.6],[14.25,13.5],[14.5,13.5]],rimM);sweep([[14.22,11.75],[14.22,11.95]],whiteM);
sweep([[28.4,22],[30,23],[31,0]],std(0x232b3a));sweep([[4,31.6],[4,30.4],[31.5,26],[32.5,27.4],[4,31.6]],std(0x39414f,{roughness:.6}));sweep([[3.9,30.9],[3.9,31.15]],glowM);for(const[y,m]of[[6,glowM],[12,glowM],[18,whiteM]]){const d=31.1-y/23;sweep([[d,y],[d,y+.45]],m)}
{const n=80,im=new T.InstancedMesh(new T.BoxGeometry(.22,.7,27),std(0x8a93a3),n),o=new T.Object3D();for(let i=0;i<n;i++){const a=ring(i/n,5),b=ring(i/n,31);o.position.set((a[0]+b[0])/2,27.6,(a[1]+b[1])/2);o.lookAt(b[0],25.6,b[1]);o.updateMatrix();im.setMatrixAt(i,o.matrix)}im.frustumCulled=false;scene.add(im)}
const glow=tex(128,128,c=>{const g=c.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.15,'rgba(215,230,255,.45)');g.addColorStop(.5,'rgba(150,185,255,.09)');g.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=g;c.fillRect(0,0,128,128)});
{const n=132,im=new T.InstancedMesh(new T.BoxGeometry(1.25,.75,.2),new T.MeshBasicMaterial({color:new T.Color(7,7.4,8)}),n),o=new T.Object3D();
 const beam=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,uniforms:{wet:U.wet},vertexShader:'varying float h;varying vec3 n,v;void main(){h=uv.y;vec4 m=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);v=normalize(-m.xyz);gl_Position=projectionMatrix*m;}',fragmentShader:'varying float h;varying vec3 n,v;uniform float wet;void main(){float d=clamp(abs(dot(n,v)),0.,1.),k=clamp(h,0.,1.);gl_FragColor=vec4(vec3(.62,.75,1.)*d*d*k*k*(.05+.08*wet),1.);}'});
 for(let i=0;i<n;i++){const u=(Math.floor(i/11)+.5)/12+(i%11-5)*.0043,p=ring(u,3.6);o.position.set(p[0],30.2,p[1]);o.lookAt(p[0]*.25,0,p[1]*.25);o.updateMatrix();im.setMatrixAt(i,o.matrix);
  if(i%11==5){const s=new T.Sprite(new T.SpriteMaterial({map:glow,blending:T.AdditiveBlending,depthWrite:false,transparent:true,opacity:.55,fog:false}));s.position.set(p[0]*.99,30,p[1]*.99);s.scale.set(26,17,1);scene.add(s);
   const b=new T.Mesh(new T.CylinderGeometry(2,11,44,20,1,true),beam),from=V(p[0],30,p[1]),dir=V(p[0]*.35,0,p[1]*.3).sub(from).normalize();b.position.copy(from).addScaledVector(dir,22);b.quaternion.setFromUnitVectors(V(0,-1,0),dir);scene.add(b)}}
 im.frustumCulled=false;scene.add(im)}

/* ---------- seyirciler (12 dilim: görünmeyen dilim çizilmez) ---------- */
const crowd=[],seats=[];
{const parts=[],add=(g,arm,skin)=>{g=g.index?g.toNonIndexed():g;const n=g.attributes.position.count;g.deleteAttribute('uv');g.setAttribute('aArm',new T.Float32BufferAttribute(new Float32Array(n).fill(arm),1));g.setAttribute('aSkin',new T.Float32BufferAttribute(new Float32Array(n).fill(skin),1));parts.push(g)};
 add(new T.CylinderGeometry(.19,.15,.62,5,1,true).scale(1,1,.68).translate(0,.42,0),0,0);add(new T.CylinderGeometry(.05,.19,.1,5,1,true).scale(1,1,.68).translate(0,.77,0),0,0);add(new T.IcosahedronGeometry(.135,0).scale(.9,1.12,1).translate(0,.89,0),0,1);add(new T.ConeGeometry(.15,.13,5,1,true).translate(0,.99,-.015),0,2);
 for(const s of[-1,1]){add(new T.CylinderGeometry(.055,.048,.3,3,1,true).translate(s*.22,.54,0),s,0);add(new T.CylinderGeometry(.045,.035,.28,3,1,true).translate(s*.22,.27,0),s,1)}
 const G=T.mergeGeometries(parts),sec=Array.from({length:12},()=>[]);
 for(const t of[T1,T2])for(let r=0;r<t.n;r++){const d=t.d+(r+.42)*t.dd,n=Math.floor(perim(d)/.64);for(let i=0;i<n;i++){const u=i/n;if((u*44)%1<.045||rnd()<.07)continue;const p=ring(u,d),s=[p[0],t.y+r*t.dy,p[1],p[2],p[3],u,rnd(),rnd()];sec[Math.min(11,Math.floor(u*12))].push(s);seats.push(s)}}
 const mat=new T.MeshLambertMaterial();mat.onBeforeCompile=s=>{Object.assign(s.uniforms,{uT:U.rt,uH:U.home,uA:U.away});s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute float aArm,aSkin;attribute vec2 aS;uniform float uT,uH,uA;')
  .replace('#include <color_vertex>','#include <color_vertex>\nif(aSkin>1.5)vColor=mix(vec3(.018,.012,.01),vec3(.16,.09,.04),step(.75,fract(aS.x*17.)));else if(aSkin>.5)vColor=mix(vec3(.42,.24,.16),vec3(.2,.1,.06),fract(aS.x*7.)*.8);')
  .replace('#include <begin_vertex>',`vec3 transformed=position;float ch=smoothstep(aS.x*.75+.04,aS.x*.75+.24,mix(uA,uH,aS.y));float w=uT*(6.+aS.x*3.)+aS.x*40.;
  if(aArm!=0.){vec3 q=transformed-vec3(aArm*.19,.68,0.);float a=aArm*(.12+ch*(2.35+.35*sin(w)));float c=cos(a),s=sin(a);q.xy=vec2(q.x*c-q.y*s,q.x*s+q.y*c);transformed=q+vec3(aArm*.19,.68,0.);}
  transformed.y+=ch*abs(sin(w*.5))*.38-(1.-ch)*.16;transformed.x+=sin(uT*(.6+aS.x)+aS.x*50.)*.03*position.y;`)};
 const o=new T.Object3D();sec.forEach(L=>{for(let i=L.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[L[i],L[j]]=[L[j],L[i]]}
  const g=G.clone(),im=new T.InstancedMesh(g,mat,L.length),a=new Float32Array(L.length*2);L.forEach((s,i)=>{const k=.94+rnd()*.2;s[8]=s[5]>.54&&s[5]<.61;o.position.set(s[0],s[1]-.02,s[2]);o.rotation.set(0,Math.atan2(-s[3],-s[4])+(rnd()-.5)*.5,0);o.scale.set(k,k*(.96+rnd()*.14),k);o.updateMatrix();im.setMatrixAt(i,o.matrix);im.setColorAt(i,new T.Color(1,1,1));a[i*2]=rnd();a[i*2+1]=s[8]?0:1});
  g.setAttribute('aS',new T.InstancedBufferAttribute(a,2));im.computeBoundingSphere();im.boundingSphere.radius+=2;im.userData.L=L;scene.add(im);crowd.push(im)})}
{/* telefon ışıkları */const n=600,p=[],s=[];for(let i=0;i<n;i++){const q=seats[Math.floor(rnd()*seats.length)];p.push(q[0]-q[3]*.3,q[1]+1,q[2]-q[4]*.3);s.push(rnd())}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('s',new T.Float32BufferAttribute(s,1));
 const m=new T.Points(g,new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{t:U.rt,c:U.home},vertexShader:'attribute float s;uniform float t,c;varying float f;void main(){float k=fract(t*(.12+s*.16)+s*91.);f=smoothstep(.05,0.,k)*(1.+3.*c)+step(.8,s)*.35;vec4 m=modelViewMatrix*vec4(position,1.);gl_PointSize=clamp((f>1.?300.:130.)/-m.z,1.,14.);gl_Position=projectionMatrix*m;}',fragmentShader:'varying float f;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(vec3(1.,1.,1.1)*f*smoothstep(.5,0.,d),1.);}'}));m.frustumCulled=false;scene.add(m)}
const flagT=tex(128,84);
{const g=new T.PlaneGeometry(2.6,1.7,12,5).translate(1.3,2.5,0),n=64,m=new T.MeshLambertMaterial({map:flagT,side:T.DoubleSide,color:0xb5b5b5}),im=new T.InstancedMesh(g,m,n),o=new T.Object3D(),sd=new Float32Array(n);let i=0,k=0;
 while(i<n&&k++<5000){const s=seats[Math.floor(rnd()*seats.length)];if(s[5]>.5&&s[5]<.65||Math.abs(s[0])<50&&s[2]>0||Math.abs(s[2])>50&&rnd()<.7)continue;o.position.set(s[0],s[1],s[2]);o.rotation.set(0,Math.atan2(-s[3],-s[4])-.2,0);o.updateMatrix();im.setMatrixAt(i,o.matrix);sd[i++]=rnd()}
 g.setAttribute('aS',new T.InstancedBufferAttribute(sd,1));m.onBeforeCompile=s=>{Object.assign(s.uniforms,{uT:U.rt,uC:U.home});s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute float aS;uniform float uT,uC;').replace('#include <begin_vertex>','vec3 transformed=position;float K=uT*(2.+aS)+aS*30.;transformed.z+=sin(position.x*2.6-K*2.5)*.2*position.x;transformed.y+=sin(position.x*1.8-K*2.)*.1*position.x;float a=sin(K)*(.2+.45*uC);transformed.xy=mat2(cos(a),sin(a),-sin(a),cos(a))*transformed.xy;transformed*=smoothstep(aS*.5,aS*.5+.12,uC);')};im.frustumCulled=false;scene.add(im)}

/* ---------- reklam panoları ve skorbord ---------- */
const ledT=tex(2048,64);ledT.wrapS=T.RepeatWrapping;const ledM=new T.MeshBasicMaterial({map:ledT,color:new T.Color(1.2,1.2,1.2)});
for(const[x,z,ry,w]of[[0,38.6,Math.PI,106],[0,-38.6,0,106],[58.8,0,-Math.PI/2,66],[-58.8,0,Math.PI/2,66]]){const g=new T.PlaneGeometry(w,1),uv=g.attributes.uv;for(let i=0;i<uv.count;i++)uv.setX(i,uv.getX(i)*w/32);const m=new T.Mesh(g,ledM);m.position.set(x,.55,z);m.rotation.y=ry;const b=new T.Mesh(new T.BoxGeometry(w,1.1,.18),std(0x10141c));b.position.set(x-Math.sin(ry)*.1,.55,z-Math.cos(ry)*.1);b.rotation.y=ry;scene.add(m,b)}
function ledDraw(txt,bg,ink){ledT.draw((c,w,h)=>{c.fillStyle=bg;c.fillRect(0,0,w,h);c.fillStyle=ink;font(c,42);c.textBaseline='middle';c.textAlign='left';const n=c.measureText(txt).width>460?2:4;for(let i=0;i<n;i++)c.fillText(txt,20+i*w/n,34,w/n-40)})}
const scrT=tex(512,256);for(const s of[-1,1]){const m=new T.Mesh(new T.PlaneGeometry(15,7.5),new T.MeshBasicMaterial({map:scrT,color:new T.Color(1.25,1.25,1.25)}));m.position.set(s*63.6,25,0);m.rotation.order='YXZ';m.rotation.y=-s*Math.PI/2;m.rotation.x=.12;const b=new T.Mesh(new T.BoxGeometry(.5,8.1,15.6),std(0x10141c));b.position.set(s*64.1,25.1,0);scene.add(m,b)}

/* ---------- gökyüzü ve şehir ---------- */
scene.add(new T.Mesh(new T.SphereGeometry(1100,24,16),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{snow:{value:0}},vertexShader:'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec3 p;'+GLSL+'void main(){vec3 d=normalize(p);vec3 c=mix(vec3(.075,.07,.11),vec3(.006,.010,.028),smoothstep(-.02,.45,d.y));vec2 q=d.xz/(max(d.y,0.)+.25)*3.;c+=vec3(.03,.032,.05)*smoothstep(.45,.8,vn(q)*.6+vn(q*2.3)*.3+vn(q*5.)*.1);gl_FragColor=vec4(c,1.);}'})));
{const g=new T.Mesh(new T.CircleGeometry(1000,48),new T.MeshBasicMaterial({color:0x080b13}));g.rotation.x=-Math.PI/2;g.position.y=-.3;scene.add(g);const wt=tex(128,256,c=>{c.fillStyle='#05070c';c.fillRect(0,0,128,256);for(let y=4;y<256;y+=9)for(let x=4;x<128;x+=9)if(rnd()<.33){c.fillStyle=['#ffd9a0','#ffc47a','#e8efff','#9fb7e8'][Math.floor(rnd()*4)];c.globalAlpha=.3+rnd()*.7;c.fillRect(x,y,4,5)}});
 const n=360,im=new T.InstancedMesh(new T.BoxGeometry(1,1,1).translate(0,.5,0),new T.MeshBasicMaterial({map:wt}),n),o=new T.Object3D();for(let i=0;i<n;i++){const a=rnd()*6.283,r=170+Math.pow(rnd(),.7)*480;o.position.set(Math.cos(a)*r,-.3,Math.sin(a)*r);o.rotation.y=rnd()*1.5;o.scale.set(14+rnd()*16,12+Math.pow(rnd(),3)*75,14+rnd()*16);o.updateMatrix();im.setMatrixAt(i,o.matrix)}im.frustumCulled=false;scene.add(im)}

/* ---------- kaleler ---------- */
const netT=tex(64,64,c=>{c.clearRect(0,0,64,64);c.strokeStyle='#fff';c.lineWidth=5;c.strokeRect(0,0,64,64)}),postM=new T.MeshStandardMaterial({color:0xffffff,roughness:.25,envMap,envMapIntensity:1}),nets={};
for(const s of[1,-1]){const g=new T.Group();g.position.x=52.5*s;g.rotation.y=s>0?0:Math.PI;scene.add(g);const cyl=(a,b,r=.06)=>{const d=b.clone().sub(a),m=new T.Mesh(new T.CylinderGeometry(r,r,d.length(),12),postM);m.position.copy(a).addScaledVector(d,.5);m.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());m.castShadow=true;g.add(m)};
 cyl(V(0,0,-3.72),V(0,2.5,-3.72));cyl(V(0,0,3.72),V(0,2.5,3.72));cyl(V(0,2.5,-3.78),V(0,2.5,3.78));for(const z of[-3.72,3.72]){cyl(V(2.1,0,z),V(2.1,2.4,z),.03);cyl(V(0,2.5,z),V(2.1,2.4,z),.02)}
 const net=(w,h,a,b)=>{const t=netT.clone();t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(w/.13,h/.13);t.needsUpdate=true;return new T.Mesh(new T.PlaneGeometry(w,h,a,b),new T.MeshStandardMaterial({map:t,transparent:true,opacity:.85,side:T.DoubleSide,depthWrite:false,roughness:.9}))};
 const b=net(7.44,2.42,40,14);b.rotation.y=Math.PI/2;b.position.set(2.1,1.21,0);g.add(b);b.userData.p=b.geometry.attributes.position.array.slice();b.frustumCulled=false;nets[s]=b;const top=net(2.1,7.44,1,1);top.rotation.x=-Math.PI/2;top.position.set(1.05,2.45,0);g.add(top);for(const z of[-3.72,3.72]){const m=net(2.1,2.45,1,1);m.position.set(1.05,1.22,z);g.add(m)}}
const cfM=std(0xd3142f);for(const x of[-52.5,52.5])for(const z of[-34,34]){const p=new T.Mesh(new T.CylinderGeometry(.02,.02,1.5,6),postM);p.position.set(x,.75,z);const f=new T.Mesh(new T.PlaneGeometry(.42,.32),cfM);f.position.set(x+.21,1.32,z);scene.add(p,f)}

/* ---------- top ---------- */
const ballM=new T.MeshStandardMaterial({color:0xf8f8f8,roughness:.32,envMap,envMapIntensity:.7});
{const f=(1+Math.sqrt(5))/2,v=[],L=Math.hypot(1,f);for(const a of[-1,1])for(const b of[-f,f])v.push([0,a,b],[a,b,0],[b,0,a]);ballM.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vO;').replace('#include <begin_vertex>','#include <begin_vertex>\nvO=position;');
 s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vO;').replace('#include <color_fragment>',`vec3 o=normalize(vO);float a=-1.,b=-1.;float d;${v.map(p=>`d=dot(o,vec3(${p.map(x=>(x/L).toFixed(4)).join(',')}));if(d>a){b=a;a=d;}else if(d>b)b=d;`).join('')}diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.03,.04,.09),smoothstep(.925,.932,a));diffuseColor.rgb*=.55+.45*smoothstep(.0,.018,abs(a-.928))*smoothstep(0.,.014,a-b+step(.93,a));`)}}
const ball=new T.Mesh(new T.SphereGeometry(.115,32,22),ballM);ball.castShadow=true;scene.add(ball);

/* ---------- oyuncular: tek geometri, kişi başına tek çizim ---------- */
const REST=[[0,0,0,-1],[0,1,0,0],[0,.06,0,1],[0,.53,0,2],[-.186,.455,0,2],[0,-.285,0,4],[.186,.455,0,2],[0,-.285,0,6],[-.092,-.05,0,1],[0,-.43,0,8],[0,-.43,0,9],[.092,-.05,0,1],[0,-.43,0,11],[0,-.43,0,12]];
/* kemikler: 0 gövde kökü,1 kalça,2 gövde,3 boyun,4-5 sol kol,6-7 sağ kol,8-10 sol bacak,11-13 sağ bacak */
const WP=[];REST.forEach(([x,y,z,p],i)=>WP[i]=p<0?V(x,y,z):WP[p].clone().add(V(x,y,z)));
/* renk yuvaları: 0 ten,1 saç,2 forma (doku),3 şort,4 çorap,5 krampon,6 göz akı,7 göz,8 dudak,9 kol,10 el,11 ön kol */
const PG=(()=>{const parts=[],add=(g,bone,slot,x=0,y=0,z=0,variant=0,rx=0,sx=1,sy=1,sz=1)=>{g=g.index?g.toNonIndexed():g;g.scale(sx,sy,sz);if(rx)g.rotateX(rx);g.translate(x,y,z);g.computeVertexNormals&&0;g.translate(WP[bone].x,WP[bone].y,WP[bone].z);const n=g.attributes.position.count,f=(v,k)=>new T.Float32BufferAttribute(new Float32Array(n*k).map((_,i)=>k==1?v:i%k?0:v),k);
  g.setAttribute('aC',f(slot,1));g.setAttribute('aV',f(variant,1));g.setAttribute('skinIndex',new T.Uint16BufferAttribute(new Uint16Array(n*4).map((_,i)=>i%4?0:bone),4));g.setAttribute('skinWeight',f(1,4));parts.push(g)};
 const lat=(p,n)=>new T.LatheGeometry(p.map(q=>new T.Vector2(q[0],q[1])),n),tap=(a,b,l,n=10)=>lat([[0,0],[a*.7,.012],[a,.05],[lerp(a,b,.35)*1.07,l*.35],[lerp(a,b,.7),l*.7],[b,l-.02],[b*.7,l+.015],[0,l+.03]].map(([x,y])=>[x,-y]).reverse(),n);
 add(lat([[0,-.15],[.12,-.14],[.172,-.05],[.166,.03],[.13,.12]],16),1,3,0,0,0,0,0,1,1,.7);
 add(lat([[.2,-.085],[.184,0],[.17,.08],[.17,.22],[.196,.36],[.198,.43],[.165,.495],[.09,.53],[.066,.545]],24),2,2,0,0,0,0,0,1,1,.74);
 add(new T.CapsuleGeometry(.052,.06,4,10),3,0,0,.03);
 const hy=.155,hz=.018;add(new T.SphereGeometry(.105,18,14),3,0,0,hy,hz,0,0,.86,1.18,.98);add(new T.SphereGeometry(.07,12,9),3,0,0,hy-.062,hz+.026,0,0,.9,.85,.95);add(new T.ConeGeometry(.015,.045,6),3,0,0,hy-.012,hz+.107,0,-.35);
 add(new T.SphereGeometry(.112,16,10,0,6.2832,0,1.55),3,1,0,hy+.018,hz-.014,1,-.32,.9,1.14,1.02);/* kısa */
 add(new T.IcosahedronGeometry(.138,2),3,1,0,hy+.05,hz-.032,2,0,.95,.95,.95);/* kıvırcık */
 add(new T.SphereGeometry(.112,16,10,0,6.2832,0,1.55),3,1,0,hy+.018,hz-.014,3,-.32,.93,1.14,1.02);add(new T.CapsuleGeometry(.075,.11,4,10),3,1,0,hy-.055,hz-.062,3,0,1.05,1,.6);/* uzun */
 add(new T.SphereGeometry(.112,16,10,0,6.2832,0,1.55),3,1,0,hy+.018,hz-.014,4,-.32,.9,1.12,1.02);add(new T.SphereGeometry(.045,10,8),3,1,0,hy+.13,hz-.07,4);/* topuz */
 add(new T.SphereGeometry(.076,14,8,0,6.2832,1.5,1.65),3,1,0,hy-.056,hz+.026,10,-.25,.93,.95,1);/* sakal */
 for(const s of[-1,1]){add(new T.SphereGeometry(.016,8,6),3,6,s*.035,hy+.014,hz+.088,0,0,1.2,.75,.7);add(new T.SphereGeometry(.0085,6,5),3,7,s*.035,hy+.014,hz+.098);add(new T.BoxGeometry(.036,.008,.012),3,1,s*.036,hy+.04,hz+.094);add(new T.SphereGeometry(.022,6,6),3,0,s*.092,hy-.005,hz,0,0,.4,1,.7)}
 add(new T.BoxGeometry(.04,.007,.01),3,8,0,hy-.062,hz+.094);
 [4,6].forEach(b=>{add(tap(.052,.043,.29),b,0);add(tap(.07,.068,.19),b,9,0,.035);add(tap(.043,.03,.24),b+1,11);add(new T.SphereGeometry(.045,8,7),b+1,10,0,-.285,0,0,0,.6,1.25,.9)});
 [8,11].forEach(b=>{add(tap(.084,.058,.43),b,0);add(tap(.098,.108,.29),b,3,0,.045);add(tap(.058,.037,.42),b+1,0);add(tap(.064,.042,.33),b+1,4,0,-.09);const f=new T.CapsuleGeometry(.044,.16,3,9);f.rotateX(Math.PI/2);add(f,b+2,5,0,-.028,.055,0,0,.95,.85,1)});
 return T.mergeGeometries(parts)})();
const inv=WP.map(p=>new T.Matrix4().makeTranslation(-p.x,-p.y,-p.z));
function makeFig(){const t=tex(256,128),u=Array.from({length:12},()=>new T.Color(1,1,1)),hv={value:1},bv={value:0},mat=new T.MeshStandardMaterial({map:t,roughness:.72});
 mat.onBeforeCompile=s=>{s.uniforms.uCol={value:u};s.uniforms.uH=hv;s.uniforms.uB=bv;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute float aC,aV;varying float vS;uniform float uH,uB;').replace('#include <begin_vertex>','#include <begin_vertex>\nvS=aC;if(aV>9.5){if(uB<.5)transformed*=0.;}else if(aV>.5&&abs(aV-uH)>.5)transformed*=0.;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying float vS;uniform vec3 uCol[12];').replace('#include <map_fragment>','int si=int(vS+.5);if(si==2){diffuseColor*=texture2D(map,vMapUv);}else{for(int i=0;i<12;i++)if(i==si)diffuseColor.rgb=uCol[i];}')};
 const m=new T.SkinnedMesh(PG,mat),B=REST.map(()=>new T.Bone());REST.forEach(([x,y,z,p],i)=>{B[i].position.set(x,y,z);p<0?m.add(B[i]):B[p].add(B[i])});m.bind(new T.Skeleton(B,inv),new T.Matrix4());m.castShadow=true;m.frustumCulled=false;scene.add(m);return{m,B,t,u,hv,bv,key:''}}
/* 0-21 oyuncular, 22 hakem, 23-24 yan hakemler, 25-26 sağlık ekibi, 27 oyuna girecek yedek */
const figs=Array.from({length:28},makeFig);
const SK=['#eec2a0','#dba57c','#bf8658','#94592f','#6b3d22','#472a18'],HR=['#17130f','#2f1d11','#5b3a1c','#b98d3e','#8f3717','#8d8d8d'];
function shirt(f,main,trim,ink,no,nm){f.t.draw((c,w,h)=>{c.fillStyle=main;c.fillRect(0,0,w,h);c.fillStyle=trim;for(const u of[.25,.75])c.fillRect(u*w-9,0,18,h);c.fillRect(0,0,w,9);c.fillStyle=ink;c.textAlign='center';c.textBaseline='alphabetic';font(c,62);c.fillText(no,w/2,104);font(c,15);c.fillText(String(nm).toLocaleUpperCase('tr'),w/2,46,92);font(c,20);c.fillText(no,20,62)})}
const setc=(f,o)=>{for(const k in o)f.u[k].set(o[k])};
const lum=c=>{const q=new T.Color(c);return .3*Math.sqrt(q.r)+.59*Math.sqrt(q.g)+.11*Math.sqrt(q.b)},dist=(a,b)=>{a=new T.Color(a).convertLinearToSRGB();b=new T.Color(b).convertLinearToSRGB();return Math.hypot(a.r-b.r,a.g-b.g,a.b-b.b)};
/* sedye ve sağlık çantası */
const stre=new T.Group();{const b=new T.Mesh(new T.BoxGeometry(.56,.045,1.95),std(0xff7a1f));stre.add(b);for(const x of[-.3,.3]){const p=new T.Mesh(new T.CylinderGeometry(.018,.018,2.6,6),postM);p.rotation.x=Math.PI/2;p.position.x=x;stre.add(p)}stre.traverse(o=>o.castShadow=true);stre.visible=false;scene.add(stre)}
const bag=new T.Mesh(new T.BoxGeometry(.42,.28,.24),std(0xd3142f));bag.castShadow=true;bag.visible=false;scene.add(bag);
const refCard=new T.Mesh(new T.PlaneGeometry(.11,.16),new T.MeshBasicMaterial({side:T.DoubleSide}));refCard.visible=false;scene.add(refCard);
const lflags=[0,1].map(()=>{const g=new T.Group(),p=new T.Mesh(new T.CylinderGeometry(.012,.012,.75,5),postM),f=new T.Mesh(new T.PlaneGeometry(.4,.3),std(0xffd21f,{emissive:0x553300}));p.position.y=-.35;f.position.set(.2,-.56,0);g.add(p,f);scene.add(g);return g});

/* ---------- konfeti, yağmur/kar, taraftar ifadeleri ---------- */
{const n=2600,g=new T.InstancedBufferGeometry(),b=new T.PlaneGeometry(.11,.17);g.index=b.index;g.setAttribute('position',b.attributes.position);const a=new Float32Array(n*4),c=new Float32Array(n*4);for(let i=0;i<n;i++){const o=[[56,-24],[56,24],[42,-36],[57,-34]][i%4];a.set([o[0],o[1],rnd(),rnd()],i*4);c.set([rnd(),rnd(),rnd(),rnd()],i*4)}
 g.setAttribute('a',new T.InstancedBufferAttribute(a,4));g.setAttribute('b',new T.InstancedBufferAttribute(c,4));g.instanceCount=n;const m=new T.Mesh(g,new T.ShaderMaterial({side:T.DoubleSide,uniforms:{t:U.conf,A:U.cA,B:U.cB,cx:U.cx},vertexShader:`attribute vec4 a,b;uniform float t,cx;uniform vec3 A,B;varying vec3 c;void main(){float x=t-a.z*1.3;vec3 p=position;float r=x*(4.+b.x*7.)+b.y*6.;p.yz=mat2(cos(r),sin(r),-sin(r),cos(r))*p.yz;p.xy=mat2(cos(r*.6),sin(r*.6),-sin(r*.6),cos(r*.6))*p.xy;float an=b.y*6.283,sp=(2.+b.z*7.),e=1.-exp(-x*1.5);vec3 o=vec3(a.x+cos(an)*sp*e-4.*e,.6+(11.+a.w*9.)*e-x*1.75,a.y+sin(an)*sp*e);o.xz+=vec2(sin(x*2.+b.w*6.),cos(x*1.7+b.x*6.))*.5*e;o.x*=cx;float l=max(0.,1.-dot(normalize(vec3(.3,1.,.2)),vec3(0.,cos(r),sin(r)))*.5);c=(b.w<.45?A:b.w<.8?B:vec3(.95))*(.5+l*.9);if(o.y<.02){o.y=.02;p.y*=.05;}if(x<0.||x>14.||distance(o,cameraPosition)<2.6)o.y=-50.;gl_Position=projectionMatrix*viewMatrix*vec4(o+p,1.);}`,fragmentShader:'varying vec3 c;void main(){gl_FragColor=vec4(c,1.);}'}));m.frustumCulled=false;scene.add(m)}
const RU={t:U.rt,sp:{value:13},ln:{value:.42},al:{value:.16}},rain=(()=>{const n=6000,p=new Float32Array(n*6),e=new Float32Array(n*2);for(let i=0;i<n;i++){const x=rnd()*40,y=rnd()*22,z=rnd()*40;p.set([x,y,z,x,y,z],i*6);e[i*2+1]=1}const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('e',new T.BufferAttribute(e,1));
 const m=new T.LineSegments(g,new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:RU,vertexShader:'attribute float e;uniform float t,sp,ln,al;varying float f;void main(){vec3 p=position;p.y-=t*sp;p.x+=t*1.5+(ln<.2?sin(t+position.z)*.8:0.);vec3 c=cameraPosition-vec3(20.,9.,20.);p=mod(p-c,vec3(40.,22.,40.))+c;p.y+=e*ln;p.x-=e*(ln<.2?ln:.05);f=p.y>0.?al*(1.+e*.7):0.;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}',fragmentShader:'varying float f;void main(){gl_FragColor=vec4(vec3(.75,.84,1.)*f,1.);}'}));m.frustumCulled=false;m.visible=false;scene.add(m);return m})();
const emT={},emo=Array.from({length:26},()=>{const s=new T.Sprite(new T.SpriteMaterial({transparent:true,depthWrite:false,fog:false}));s.visible=false;scene.add(s);return s}),emTex=ch=>emT[ch]||(emT[ch]=tex(64,64,c=>{c.font='50px sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(ch,32,36)}));
const farSeats=seats.filter(s=>s[2]<-43&&s[1]<9&&Math.abs(s[0])<56).sort((a,b)=>a[0]-b[0]);
const bott=Array.from({length:4},()=>{const m=new T.Mesh(new T.CylinderGeometry(.045,.05,.24,8),new T.MeshStandardMaterial({color:0x9fd2ff,transparent:true,opacity:.85,roughness:.2}));m.visible=false;scene.add(m);return m});

/* ---------- işleme zinciri ve kalite ---------- */
const comp=new T.EffectComposer(renderer,new T.WebGLRenderTarget(4,4,{type:T.HalfFloatType,samples:4}));comp.addPass(new T.RenderPass(scene,camera));const bloom=new T.UnrealBloomPass(new T.Vector2(4,4),.3,.55,1);comp.addPass(bloom);comp.addPass(new T.OutputPass());
const Q=[{n:'düşük',pr:1,sh:1,cr:.4,gr:0,bl:false},{n:'orta',pr:1.5,sh:1,cr:.75,gr:.5,bl:true},{n:'yüksek',pr:2,sh:3,cr:1,gr:1,bl:true}];let qi=1,sw=0,sh_=0;try{const q=localStorage.getItem('m3q');if(q!=null)qi=clamp(+q|0,0,2)}catch(e){}
function setQ(i,save){qi=i;const q=Q[i];suns.forEach((l,k)=>l.castShadow=k<q.sh);crowd.forEach(m=>m.count=Math.floor(m.userData.L.length*q.cr));blades.count=Math.floor(NB*q.gr);bloom.enabled=q.bl;sw=0;if(save)try{localStorage.setItem('m3q',i)}catch(e){}}
function fit(){const w=Math.max(2,cv.clientWidth),h=Math.max(2,cv.clientHeight);if(w===sw&&h===sh_)return;sw=w;sh_=h;const pr=Math.min(devicePixelRatio||1,Q[qi].pr);renderer.setPixelRatio(pr);renderer.setSize(w,h,false);comp.setPixelRatio(pr);comp.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix()}

/* ================= MAÇ VERİSİ ================= */
const cache=new WeakMap();
const KICK=new Set(['thr','lng','crs','sht','shf','fks','pks','clr','ot','ovr','cek','sw','bak','go_ko','go_co','go_fk','go_gk','go_pk','go_ind']),SHOT=new Set(['sht','shf','shh','fks','pks']),RES=new Set(['goal','save','post','wide','blk','ofg']);
function prep(m){const n=m.F.length,l=m.log.length;let d=cache.get(m);if(d&&d.n===n&&d.l===l)return d;d={n,l,cum:new Float32Array(22*n),st:Array.from({length:22},()=>[]),hd:Array.from({length:22},()=>[]),th:Array.from({length:22},()=>[]),shots:[],goals:[],cards:[],holds:[],cams:[],ko:[]};const F=m.F,h2=m.HS&&m.HS[1]?m.HS[1]:1e9,put=(a,f)=>{if(!a.some(x=>Math.abs(x-f)<4))a.push(f)};
 for(let f=1;f<n;f++){const A=F[f-1],B=F[f];for(let i=0;i<22;i++){const q=Math.hypot(B[i*2]-A[i*2],B[i*2+1]-A[i*2+1]);d.cum[f*22+i]=d.cum[f*22-22+i]+(q<2?q:0)}
  const o=m.FO[f-1];if(o>=0&&m.FO[f]==-1&&m.FS[f]==0&&Math.hypot(B[44]-A[44],B[45]-A[45])>.55)put(d.st[o],f)}
 /* kaleci topu elinde mi: topu rakipten aldıysa evet */
 let lo=-1,hs=-1;for(let f=0;f<n;f++){const o=m.FO[f];if(o>=0&&o!==lo){if(o%11==0&&lo>=0&&(lo<11)!=(o<11))hs=f;lo=o}if(hs>=0&&(o<0||o%11)){d.holds.push([hs,f]);hs=-1}}
 const L=m.log;L.forEach((e,q)=>{const f=clamp(e.k-1,0,n-1);if(e.p>=0&&e.p<22){if(e.t=='go_th')put(d.th[e.p],f);else if(e.t=='shh'||e.t=='hd'||e.t=='crs0')put(d.hd[e.p],f);else if(KICK.has(e.t))put(d.st[e.p],f)}
  if(e.t=='go_ko')d.ko.push(f);if(e.t=='yc'||e.t=='rd'||e.t=='rd2')d.cards.push({f,p:e.p,red:e.t!='yc'});
  if(SHOT.has(e.t)){let r=null;for(let j=q+1;j<L.length&&L[j].k-e.k<45;j++){if(SHOT.has(L[j].t))break;if(RES.has(L[j].t)){r=L[j];break}}const fr=r?r.k-1:f+18,dr=(e.s==0)==(f<h2)?1:-1;d.shots.push({f,fr:clamp(fr,f+1,n-1),s:e.s,p:e.p,k:e.t,r:r?r.t:'',dr,gk:(1-e.s)*11})}
  if(e.t=='goal'){const dr=(e.s==0)==(f<h2)?1:-1,sh=d.shots.length&&f-d.shots[d.shots.length-1].f<45&&d.shots[d.shots.length-1].s==e.s?d.shots[d.shots.length-1]:null;const a=F[Math.max(0,f-1)],b=F[Math.max(0,f-2)];let vx=a[44]-b[44],vy=a[45]-b[45];if(Math.abs(vx)<.35)vx=.35*dr;const gx=dr>0?105:0,u=(gx-a[44])/vx,y0=clamp(a[45]+vy*clamp(u,0,3),30.75,37.25),z0=clamp(lerp(a[46],F[f][46],.5),.12,2.25);
   d.goals.push({f,s:e.s,p:e.p,dr,sh,y0,z0,y1:clamp(y0+vy/Math.abs(vx)*1.7,30.6,37.4),z1:clamp(z0+(a[46]-b[46])*1.2,.15,2.2),tt:clamp(1.75/Math.abs(vx),.4,2.2)})}});
 /* kameralar: vuruş yakın çekimi yalnız golde değil kaleyi bulan her şutta (gol önceden belli olmasın) */
 for(const s of d.shots){if(!(s.r=='goal'||s.r=='save'||s.r=='post'||s.r=='ofg'||s.k=='pks'))continue;const pre=s.k=='pks'||s.k=='fks'?20:10;d.cams.push({a:s.f-pre,b:s.fr+(s.r=='goal'?6:8),t:'shot',s})}
 for(const g of d.goals){const a=g.f+6;if(g.s==0)d.cams.push({a,b:a+15,t:'fans',g});d.cams.push({a:g.s==0?a+15:a+4,b:g.f+75,t:'joy',g})}
 for(const c of d.cards)d.cams.push({a:c.f-3,b:c.f+28,t:'card',c});[0,h2].forEach(f0=>{const k=d.ko.find(x=>x>=f0);if(k!=null&&k<f0+90)d.cams.push({a:f0-1,b:k+11,t:'ko'})});
 cache.set(m,d);return d}
/* f karesinde (ondalıklı) konum: yumuşak eğri; ışınlanma varsa düz */
function pos(m,j,f,o=[0,0]){const F=m.F,n=F.length-1;f=clamp(f,0,n-.001);const i=Math.floor(f),u=f-i,a=F[i],b=F[i+1]||a,k=j*2;let x1=a[k],y1=a[k+1],x2=b[k],y2=b[k+1];if(x1!==x1||x2!==x2){if(x1!==x1&&x2!==x2)return null;o[0]=x1===x1?x1:x2;o[1]=y1===y1?y1:y2;return o}if(Math.hypot(x2-x1,y2-y1)>2){o[0]=x1;o[1]=y1;return o}
 const p=F[Math.max(0,i-1)],q=F[Math.min(n,i+2)];let x0=p[k],y0=p[k+1],x3=q[k],y3=q[k+1];if(x0!==x0||Math.hypot(x0-x1,y0-y1)>2){x0=x1;y0=y1}if(x3!==x3||Math.hypot(x3-x2,y3-y2)>2){x3=x2;y3=y2}const c=(a,b,c,d)=>.5*(2*b+(c-a)*u+(2*a-5*b+4*c-d)*u*u+(3*b-a-3*c+d)*u*u*u);o[0]=c(x0,x1,x2,x3);o[1]=c(y0,y1,y2,y3);return o}
const near=(a,f,w0,w1)=>{let r=null;for(const x of a)if(f>=x-w0&&f<=x+w1&&(r==null||Math.abs(f-x)<Math.abs(f-r)))r=x;return r};
const goalAt=(d,f)=>{for(const g of d.goals)if(f>=g.f-1&&f<g.f+90)return g;return null};
function ballAt(m,d,f){const g=goalAt(d,f);if(g&&f>g.f-1){const gx=g.dr*52.5,x=f-(g.f-1);if(x<1){const a=m.F[Math.max(0,g.f-1)];return V(lerp(a[44]-52.5,gx,x),.115+lerp(a[46],g.z0,x),lerp(a[45],g.y0,x)-34)}
   const q=(x-1)/g.tt;if(q<1)return V(gx+g.dr*2.25*q,.115+lerp(g.z0,g.z1,q),lerp(g.y0,g.y1,q)-34);const s=(x-1-g.tt)/10,fall=.115+Math.max(0,g.z1-4.5*s*s);return V(gx+g.dr*(2.25-.8*(1-Math.exp(-s*2.2))),fall,g.y1-34)}
 const F=m.F,n=F.length-1;f=clamp(f,0,n-.001);const i=Math.floor(f),u=f-i,a=F[i],b=F[i+1]||a;let k=u;if(Math.hypot(a[44]-b[44],a[45]-b[45])>6)k=0;const y=.115+Math.max(0,lerp(a[46],b[46],k));return V(lerp(a[44],b[44],k)-52.5,y,lerp(a[45],b[45],k)-34)}
function smBall(m,d,f){const v=V(0,0,0);let n=0;const c=ballAt(m,d,f);for(let i=-4;i<=4;i++){const b=ballAt(m,d,f+i*2.6);if(b.distanceTo(c)<34){v.add(b);n++}}return v.multiplyScalar(1/n)}
const ppos=(m,j,f)=>{const p=pos(m,j,f);return p?V(p[0]-52.5,0,p[1]-34):null};
function smP(m,j,f){const v=V(0,0,0);let n=0;for(let i=-3;i<=3;i++){const p=ppos(m,j,f+i*2);if(p){v.add(p);n++}}return n?v.multiplyScalar(1/n):V(0,0,0)}

/* ================= DURUŞLAR ================= */
function apply(F,o){const B=F.B;B[0].rotation.set(0,0,o.roll||0);B[0].position.y=o.lift||0;for(let i=0;i<2;i++){const a=4+i*2,t=8+i*3;B[t].rotation.x=o.th[i];B[t+1].rotation.x=o.kn[i];B[t+2].rotation.x=clamp(-(o.th[i]+o.kn[i])*.75,-1.1,.5);B[a].rotation.set(o.ax[i],0,o.az[i]);B[a+1].rotation.x=o.el[i]}
 B[2].rotation.set(o.lean,o.ty,0);B[1].rotation.y=-o.ty*.5;B[3].rotation.x=o.nk;const dep=i=>.05+.43*Math.cos(o.th[i])+Math.max(.43*Math.cos(o.th[i]+o.kn[i])+.075,.06);let Y=Math.max(dep(0),dep(1));B[1].position.set(0,0,0);if(o.roll)Y=lerp(Y,0,Math.min(1,Math.abs(o.roll)/1.4));B[1].position.y=Y}
function base(v,ph,id){const a=clamp(v/7.5),mv=ss(.25,1.5,v),o={th:[],kn:[],ax:[],az:[],el:[],lean:.05+.2*a,ty:Math.sin(ph)*.16*mv,nk:-.1*a,roll:0,lift:0},br=Math.sin(U.rt.value*2.2+id)*.03;
 for(let i=0;i<2;i++){const q=ph+(i?Math.PI:0),s=Math.sin(q);o.th[i]=-(s*(.32+.62*a)+.16*a)*mv-.06*(1-mv);o.kn[i]=(.18+.12*a+Math.max(0,Math.cos(q+.25))*(.55+1.15*a))*mv+.1*(1-mv);o.ax[i]=s*(.3+.65*a)*mv;o.az[i]=(i?1:-1)*(.16+br);o.el[i]=-(.35+1.1*a)*mv-.18*(1-mv)}return o}
function mix(o,k,p){k=clamp(k);if(!k)return;for(const n in p)if(Array.isArray(p[n]))for(let i=0;i<2;i++)o[n][i]=lerp(o[n][i],p[n][i],k);else o[n]=lerp(o[n],p[n],k)}
const W0={th:[.75,-.2],kn:[1.55,.25],ax:[-.5,.6],az:[-1,1.35],el:[-.5,-.3],lean:.02,ty:-.35},W1={th:[-1.05,.12],kn:[.28,.22],ax:[.6,-.5],az:[-.7,1.2],el:[-.3,-.3],lean:-.18,nk:.3,ty:.4},JOY={ax:[-.25,-.25],az:[-2.55,2.55],el:[-.15,-.15],lean:-.1,nk:-.25},WING={ax:[-.1,-.1],az:[-1.62,1.62],el:[-.1,-.1],nk:-.2};
let IJ=null;/* sakatlık molası: {of: yanına gelenlerin kayması} */
function posePlayer(m,d,j,f,B){const F=figs[j],p=pos(m,j,f);F.m.visible=!!p;if(!p)return;const x=p[0]-52.5+(IJ?IJ.of[j*2]:0),z=p[1]-34+(IJ?IJ.of[j*2+1]:0),a=pos(m,j,f-3,[0,0])||p,b=pos(m,j,f+3,[0,0])||p;let vx=(b[0]-a[0])/.6,vz=(b[1]-a[1])/.6,v=Math.hypot(vx,vz);if(v>12){v=0;vx=vz=0}if(IJ){/* oyun durdu: herkes ayakta bekler, yaklaşanlar koşar */v=0;vx=vz=0;const o=IJ.of,q=IJ.q;if((o[j*2]||o[j*2+1])&&(q<.22||q>.55&&q<.9)){const l=Math.hypot(o[j*2],o[j*2+1])||1,s=q<.4?1:-1;v=2.6;vx=o[j*2]/l*v*s;vz=o[j*2+1]/l*v*s}}
 let bx=B.x-x,bz=B.z-z;const bl=Math.hypot(bx,bz)||1,k=ss(.5,1.8,v);let dx=(v?vx/v:0)*k+bx/bl*(1-k),dz=(v?vz/v:0)*k+bz/bl*(1-k);const st=IJ?null:near(d.st[j],f,4,4.5),hd=IJ?null:near(d.hd[j],f,5,5),th=IJ?null:near(d.th[j],f,14,4),sd=j<11?0:1;
 if(st!=null){/* vururken topun gideceği yöne dön */const g=goalAt(d,st+4),q=ballAt(m,d,st+3),p0=ballAt(m,d,st);let ux=q.x-p0.x,uz=q.z-p0.z,l=Math.hypot(ux,uz);if(l>.5){const w=.75*(1-Math.abs(f-st)/5);dx=lerp(dx,ux/l,w);dz=lerp(dz,uz/l,w)}}
 const yaw=Math.atan2(dx,dz);F.m.position.set(x,0,z);F.m.rotation.y=yaw;const i=Math.floor(clamp(f,0,d.n-1.001)),cum=lerp(d.cum[i*22+j],d.cum[Math.min(d.n-1,i+1)*22+j],f-Math.floor(f)),ph=IJ?U.rt.value*7+j:cum*2.3+j*1.3,o=base(v,ph,j);
 if(st!=null){mix(o,ss(st-4,st-1.8,f)*(1-ss(st-1,st,f)),W0);mix(o,ss(st-1,st,f)*(1-ss(st+1,st+4.5,f)),W1)}
 if(hd!=null){const q=1-Math.pow((f-hd)/5,2);o.lift=.42*q;mix(o,q,{az:[-.9,.9],lean:lerp(-.25,.35,ss(hd-1,hd+1,f)),nk:lerp(-.35,.3,ss(hd-1,hd+1,f))})}
 if(th!=null){const q=ss(th-14,th-9,f)*(1-ss(th,th+4,f)),s=ss(th-2,th+.5,f);mix(o,q,{ax:[lerp(-3.05,-2.1,s),lerp(-3.05,-2.1,s)],az:[-.12,.12],el:[lerp(-1.1,-.15,s),lerp(-1.1,-.15,s)],lean:lerp(-.2,.2,s)})}
 if(j%11==0){/* kaleci */const danger=ss(34,16,Math.hypot(B.x-x,B.z-z))*(1-ss(2,4.5,v)),hold=d.holds.some(h=>f>=h[0]&&f<h[1]);if(!hold)mix(o,danger*.9,{th:[-.6,-.6],kn:[.95,.95],ax:[-.5,-.5],az:[-.55,.55],el:[-.7,-.7],lean:.36,nk:-.25});else mix(o,1,{ax:[-.95,-.95],az:[.12,-.12],el:[-1,-1]});
  for(const s of d.shots){if(s.gk!==j||f<s.fr-6||f>s.fr+34)continue;if(!(s.r=='goal'||s.r=='save'||s.r=='post'))break;{/* kalecinin yanından geçilmişse boşuna uçmasın */const a=ppos(m,j,s.f),q=m.F[s.f];if(!a||(q[44]-52.5-a.x)*s.dr>-1.2)break}const g=ppos(m,j,s.fr-4)||V(x,0,z),t=s.r=='goal'?(d.goals.find(q=>q.sh===s)||{}):null,ty=t&&t.y0!=null?t.y0-34:m.F[s.fr][45]-34,dy=ty-g.z,hi=t&&t.z0!=null?t.z0:m.F[s.fr][46];if(Math.abs(dy)<.55&&hi<1.5&&s.r!='goal')break;
   const kk=clamp(Math.abs(dy)/1.5,.35,1),sg=-Math.sign(-Math.sin(yaw)*(dy||.1))||1,in_=ss(s.fr-5,s.fr,f),out=1-ss(s.fr+18,s.fr+32,f),w=in_*out;mix(o,w,{th:[-.1,.25],kn:[.15,.75],ax:[-.25,-.3],az:[-2.85,2.75],el:[-.1,-.2],lean:.02,nk:-.1});o.roll=sg*1.42*kk*w;const q=(f-s.fr+4)/10;o.lift=f<s.fr+6?Math.max(.17*w,(.2+clamp(hi,.2,1.6)*1.05*Math.sin(clamp(q*1.05)*Math.PI))*w*kk):.17*w;break}}
 const g=goalAt(d,f);if(g&&f>g.f+3){const w=ss(g.f+3,g.f+9,f)*(1-ss(g.f+74,g.f+88,f));if(sd===g.s&&j%11){const r=ss(2,4.5,v);mix(o,w*r,j===g.p||j%2?WING:JOY);mix(o,w*(1-r),JOY);if(r<.5)o.lift=Math.abs(Math.sin(U.rt.value*5+j))*.22*w}else if(sd!==g.s&&j%11)mix(o,w*(1-ss(1,3,v)*.6),j%3?{ax:[.35,.35],az:[-.75,.75],el:[-1.35,-1.35],nk:.5,lean:.16}:{ax:[-.35,-.35],az:[-2.3,2.3],el:[-2.2,-2.2],nk:.35})}
 apply(F,o)}
function poseRef(m,d,f,B){const F=figs[22],n=m.F.length-1,q=k=>{const g=clamp(k,0,n-.001),i=Math.floor(g),a=m.F[i],b=m.F[i+1]||a;return[lerp(a[47],b[47],g-i),lerp(a[48],b[48],g-i)]},p=q(f);if(p[0]!==p[0]){F.m.visible=false;return}F.m.visible=true;const x=p[0]-52.5,z=p[1]-34,a=q(f-3),b=q(f+3),vx=(b[0]-a[0])/.6,vz=(b[1]-a[1])/.6,v=IJ?0:Math.min(8,Math.hypot(vx,vz)),k=ss(.5,1.8,v);const c=d.cards.find(c=>f>=c.f-2&&f<c.f+26),to=c&&ppos(m,c.p,f)||B;const bl=Math.hypot(to.x-x,to.z-z)||1;
 F.m.position.set(x,0,z);const kk=c?k*.3:k;F.m.rotation.y=Math.atan2((v?vx/v:0)*kk+(to.x-x)/bl*(1-kk),(v?vz/v:0)*kk+(to.z-z)/bl*(1-kk));F.ph=(F.ph||0)+v*.02;const o=base(v,(p[0]+p[1])*1.6,22);refCard.visible=!!c;if(c){const w=ss(c.f-2,c.f+3,f)*(1-ss(c.f+20,c.f+26,f));mix(o,w,{ax:[o.ax[0],-.15],az:[-.16,2.95],el:[-.2,-.05]});refCard.material.color.set(c.red?0xff1f1f:0xffdd1f)}apply(F,o);if(c){F.m.updateMatrixWorld(true);refCard.position.set(0,-.36,0).applyMatrix4(F.B[7].matrixWorld);refCard.rotation.y=F.m.rotation.y}}
function poseLines(m,f,B,h2,flag){const i=clamp(Math.floor(f),0,m.F.length-1),A=m.F[i],xs=t=>{const a=[];for(let k=0;k<11;k++){const v=A[(t*11+k)*2];if(v===v)a.push(v)}return a.sort((p,q)=>p-q)},tr=h2?0:1,Rt=xs(tr),Lt=xs(1-tr),bx=B.x+52.5,want=[Math.min(104,Math.max(52.5,Rt.length>1?Rt[Rt.length-2]:52.5,bx)),Math.max(1,Math.min(52.5,Lt.length>1?Lt[1]:52.5,bx))];
 for(let s=0;s<2;s++){const F=figs[23+s];F.m.visible=true;const px=F.x==null||Math.abs(F.x-want[s])>12?want[s]:F.x+clamp(want[s]-F.x,-.14,.14);F.v=lerp(F.v||0,Math.abs(px-(F.x??px))*45,.15);F.d=(F.d||0)+(px-(F.x??px));F.x=px;F.m.position.set(px-52.5,0,s?35.6:-35.6);F.m.rotation.y=s?Math.PI:0;const o=base(Math.min(6,F.v),F.d*2.4,23+s),up=flag==s+1;mix(o,1,up?{az:[-.16,3.05],ax:[o.ax[0],0],el:[-.2,-.05]}:{az:[-.16,.35],ax:[o.ax[0],0],el:[-.2,-.2]});apply(F,o);F.m.updateMatrixWorld(true);lflags[s].position.set(0,-.27,0).applyMatrix4(F.B[7].matrixWorld);F.B[7].getWorldQuaternion(lflags[s].quaternion)}}
function netAt(d,f){for(const s of[1,-1]){const N=nets[s];let g=null;for(const q of d.goals)if(q.dr===s&&f>=q.f-1&&f<q.f+90)g=q;if(!g&&!N.userData.on)continue;N.userData.on=!!g;const at=N.geometry.attributes.position,a=at.array,o=N.userData.p;let k=0,cz=0,cy=0;if(g){const x=(f-g.f-g.tt*.8)/10;k=x>0?(x<.09?x/.09:Math.exp(-(x-.09)*2.6)*(.72+.28*Math.cos((x-.09)*13))):0;cz=-(g.y1-34)*s;cy=g.z1-1.21}
 for(let i=0;i<a.length;i+=3){const dx=o[i]-cz,dy=o[i+1]-cy,e=Math.exp(-(dx*dx+dy*dy)/.75),ed=Math.min(1,(3.72-Math.abs(o[i]))*2.2)*Math.min(1,(1.23-Math.abs(o[i+1]))*4+.25);a[i+2]=k*e*ed*.95+.1*k*Math.sin(dx*5-f*2)*ed*Math.exp(-dx*dx*.3)}at.needsUpdate=true;N.geometry.computeVertexNormals()}}

/* sakatlık molası sahnesi: q 0-.2 ekip koşar, .2-.5 tedavi, .5-.88 sedyeyle taşınır, sonra yedek hazır */
function injScene(J){const q=J.q,sd=J.y<34?-1:1,ix=J.x-52.5,z0=J.y-34,ez=sd*37.2,mv=ijE((q-.56)/.32),iz=lerp(z0,ez,mv),on=q>=.5,up=ss(.5,.57,q)*(1-ss(.86,.9,q)),h=.1+.62*up,F=figs[J.p],rt=U.rt.value;
 /* yerdeki oyuncu: sırtüstü, baş kenar çizgisine doğru */
 F.m.visible=true;F.m.rotation.y=sd<0?0:Math.PI;F.m.position.set(ix,0,iz-sd*.9);const o=base(0,0,0),pn=on?.25:q<.3?1:.6,w=Math.sin(rt*3)*.12*pn;mix(o,1,{th:[-.95-w,-.12],kn:[1.35+w,.18],ax:[-.75-w,-.55],az:[.05,.35],el:[-.9,-.3],lean:.12*pn,nk:.2*pn*Math.sin(rt*2)});apply(F,o);F.B[1].position.y=.95;F.B[0].rotation.set(-Math.PI/2,0,0);F.B[0].position.y=h+.06;
 stre.visible=q>.18;stre.position.set(on?ix:ix+1.5,on?h-.03:.05,iz);bag.visible=q>.16&&q<.52;bag.position.set(ix-1.35,.14,z0+sd*.7);
 for(let i=0;i<2;i++){const M=figs[25+i],d=i?1:-1;M.m.visible=true;let x,z,yaw,o2;if(q<.2){const u=ijE(q/.2);x=ix+d*lerp(1.6,.82,u);z=lerp(ez,z0+sd*.15,u);yaw=sd<0?0:Math.PI;o2=base(5.2*(1-ss(.17,.2,q)),rt*11+i*2,25+i)}
  else if(!on){x=ix+d*.82;z=z0+sd*.15;yaw=d<0?Math.PI/2:-Math.PI/2;o2=base(0,0,25+i);const a=Math.sin(rt*4+i*2)*.12;mix(o2,1,{th:[-1.35,.05],kn:[1.55,1.7],lean:.62,nk:.25,ax:[-.95+a,-.75-a],az:[-.12,.12],el:[-.5,-.6]})}
  else{const u=ss(.5,.56,q);x=lerp(ix+d*.82,ix,u);z=iz+d*1.32*(d*sd>0?1:1)*lerp(.2,1,u);yaw=sd<0?Math.PI:0;const wk=q>.56&&q<.88?2.6:.0;o2=base(wk,rt*8+i*Math.PI,25+i);mix(o2,1,{ax:[d*sd>0?.35:-.35,d*sd>0?.35:-.35],az:[-.16,.16],el:[-.12,-.12]})}
  M.m.position.set(x,0,z);M.m.rotation.y=yaw;apply(M,o2);if(q>=.2&&!on)M.B[1].position.y=.47}
 const S=figs[27],sb=q>.55?ijNew():null;S.m.visible=!!sb;if(sb){const k='y'+sb.n;if(S.key!==k){S.key=k;const g=figs[J.p],gk=J.p%11==0;dress(S,J.s,sb.n,'',gk)}const o3=base(0,0,27);const a=Math.abs(Math.sin(rt*5));mix(o3,1,{th:[-.5*a,-.1],kn:[1*a,.15],az:[-.5,.5],el:[-1.2,-1.2]});o3.lift=.12*a;S.m.position.set(0,0,sd*35.1);S.m.rotation.y=sd<0?0:Math.PI;apply(S,o3)}return{ix,iz,z0,sd,sb}}
function camInj(J,I){const q=J.q;if(q>.885&&I.sb)return[V(2.6,1.5,I.sd*31.2),V(0,1.05,I.sd*35.1),40];const a=lerp(-.55,.75,clamp(q/.885)),r=lerp(6.6,5.2,ss(0,.35,q));return[V(I.ix+Math.sin(a)*r,lerp(2.5,1.75,ss(0,.4,q)),I.iz-I.sd*Math.cos(a)*r),V(I.ix,.62,I.iz),44]}

/* ================= KAMERALAR ================= */
const KO=()=>[V(3.2,1.55,8.2),V(-.6,1.05,0),42];
const air=t=>{const a=.9+t*.045;return[V(Math.sin(a)*150,78,Math.cos(a)*125),V(0,2,0),36]};
/* maç öncesi: geri sayım boyunca stadyumun üstünde dolaşır, son 8 saniyede içeri süzülüp santraya iner */
const FLY=8;function camIntro(T0){if(T0>FLY)return air(-T0);const u=1-T0/FLY,e=u*u*(3-2*u),k=KO(),a=air(-FLY);const c=new T.CatmullRomCurve3([a[0],V(66,62,66),V(30,35,33),V(13,13,19),k[0]]);return[c.getPoint(e),a[1].clone().lerp(k[1],ss(.35,1,u)),lerp(a[2],k[2],e)]}
function camTV(m,d,f){const b=smBall(m,d,f),A=camera.aspect,p=V(clamp(b.x*.74,-36,36),17,48.5),l=V(clamp(b.x,-47,47),.6,clamp(b.z*.62-1.2,-19,14)),D=p.distanceTo(l),third=ss(22,42,Math.abs(b.x)),ext=lerp(41,33,third),fv=2*Math.atan(ext/2/D/A)*57.3;return[p,l,clamp(fv,11,50)]}
/* vuran oyuncunun önünü en az oyuncunun kapattığı açı */
function clearAng(m,ps,f0,f1,who,list,R,at0){let best=list[0],bs=1e9;list.forEach((a,q)=>{const c=at0(a,R);let b=q*.25;for(const f of[f0,(f0+f1)/2,f1])for(let j=0;j<22;j++){if(j===who)continue;const p=ppos(m,j,f);if(!p)continue;const dx=ps.x-c.x,dz=ps.z-c.z,L=Math.hypot(dx,dz),t=((p.x-c.x)*dx+(p.z-c.z)*dz)/L,o=Math.abs((p.x-c.x)*dz-(p.z-c.z)*dx)/L;if(t>-1&&t<L-.4&&o<.55+.4*(1-t/L))b+=t<2.5?2:1}if(Math.abs(c.z)>38||Math.abs(c.x)>57)b+=3;if(b<bs){bs=b;best=a}});return best}
function camShot(m,d,f,c){const s=c.s,ps=ppos(m,s.p,s.f)||V(s.dr*38,0,0),g=V(s.dr*52.5,1.1,0),n=V(ps.x-g.x,0,ps.z).normalize(),rot=(a,r)=>V(ps.x+(n.x*Math.cos(a)-n.z*Math.sin(a))*r,0,ps.z+(n.x*Math.sin(a)+n.z*Math.cos(a))*r);if(c.an==null)c.an=clearAng(m,ps,s.f-6,s.f+1,s.p,[.3,-.3,.6,-.6,.9,-.9,1.2,-1.2],5.8,rot);
 const u=clamp((f-c.a)/(c.b-c.a)),D=Math.hypot(ps.x-g.x,ps.z),p=rot(c.an,lerp(6.4,5.2,u)).setY(1.65),b=ballAt(m,d,f),l=ps.clone().lerp(g,clamp(9/Math.max(9,D)*.8+.1)*Math.cos(c.an*.6)).setY(1.15).lerp(b,.22+.3*ss(s.f,s.fr,f));return[p,l,lerp(48,40,u)]}
function camFans(c,f){const u=clamp((f-c.a)/(c.b-c.a)),s=c.g.dr;return[V(s*(46.5+u),3.1,17-u*3),V(s*66,8.2,1-u*6),46]}
function camJoy(m,d,f,c){const g=c.g,j=g.p>=0?g.p:g.s*11+9,p=smP(m,j,f),s0=ppos(m,j,g.f)||p,cr=V(g.dr*49.5,0,s0.z<0?-30:30),n=cr.clone().sub(s0).setY(0).normalize(),u=clamp((f-c.a)/(c.b-c.a)),a=lerp(.5,-.25,u),q=V(n.x*Math.cos(a)-n.z*Math.sin(a),0,n.x*Math.sin(a)+n.z*Math.cos(a));return[p.clone().addScaledVector(q,lerp(7,5.6,u)).setY(lerp(1.7,1.15,u)),p.clone().setY(1.12),42]}
function camCard(m,f,c){const a=ppos(m,c.c.p,f)||V(0,0,0),F=m.F[clamp(Math.floor(f),0,m.F.length-1)],r=V(F[47]-52.5,0,F[48]-34),mid=a.clone().lerp(r,.65),n=V(a.z-r.z,0,r.x-a.x);if(n.length()<.1)n.set(0,0,1);n.normalize();if(n.z<0)n.negate();return[mid.clone().addScaledVector(n,8).setY(1.8),mid.clone().setY(1.25),36]}
function camRep(m,d,g,f,part,u){const s=g.sh,j=s?s.p:g.p>=0?g.p:g.s*11+9;if(part==0){const ps=ppos(m,j,s?s.f:g.f)||V(g.dr*40,0,0),zs=ps.z>0?-1:1,b=ballAt(m,d,f),l=ps.clone().setY(.95).lerp(b,.25*ss(0,1,u));const rt=(a,r)=>V(ps.x+Math.cos(a)*r*g.dr,0,ps.z+Math.sin(a)*r*zs);if(g.an==null){const f0=s?s.f:g.f;g.an=clearAng(m,ps,f0-4,f0+3,j,[1.85,-1.85,2.4,-2.4,1.3,-1.3,2.9],4.3,rt)}return[rt(g.an+(g.an>0?1:-1)*lerp(.4,-.4,u),4.3).setY(.6+.5*u),l,44]}const sd=g.y1>34?1:-1;return[V(g.dr*56.9,1.25+.4*u,sd*(4.7-u*.8)),V(g.dr*48.5,1.35,sd*1),50]}

/* ================= EKRAN ================= */
const hud=document.createElement('canvas'),hx=hud.getContext('2d');let HW=520,HH=300;
let last=0,cutK='',fpsN=0,fpsT=0,slow=0,joyT=-1e9,joyS=0,lastSc='',setup='',lastBall=null,ex=null;
function dress(F,s,nm,no,g){const k=LV.kc,gkc=[['#ff8a1f','#19c2a0','#c64bff'],['#f4d21f','#4be36b','#ff6fb1']],pick=s=>gkc[s].find(c=>dist(c,k[0])>.45&&dist(c,k[1])>.45)||gkc[s][0],T0=LV.TM[s],main=g?pick(s):k[s];let trim=g?'#15171c':dist(col(T0.c2),main)<.2?col(T0.c1):col(T0.c2);if(dist(trim,main)<.2)trim='#ffffff';
 const pl=(typeof P!='undefined'&&P.find(x=>x&&x.n===nm))||{n:nm,age:25},a=avF(pl);shirt(F,main,trim,g?'#111':lvInk(k[s]),no,lvSn(nm));setc(F,{0:SK[a[0]],1:HR[a[2]],3:g?'#15171c':trim,4:main,5:['#f2f2f2','#ffd21f','#35e0c0','#ff5a3c','#1b1d24'][hs(nm)%5],6:'#e9e6e2',7:'#120d0b',8:'#6e2f2a',9:main,10:g?'#f3f3f3':SK[a[0]],11:g?main:SK[a[0]]});F.hv.value=a[1]==5?0:a[1]==2?2:a[1]==3?3:a[1]==4?4:1;F.bv.value=a[3]>=2?1:0}
function kits(){const A=LV.TM[0],B=LV.TM[1],k=LV.kc,key=[LV.sd,k,A.c2,B.c2].join();const wx=LV.m.wx||{};
 if(key!==setup){setup=key;joyT=-1e9;lastSc='';figs.forEach(f=>f.key='');figs[23].x=figs[24].x=null;U.cA.value.set(col(A.c1));U.cB.value.set(col(A.c2));
  const c1=new T.Color(col(A.c1)),c2=new T.Color(col(A.c2)),a1=new T.Color(k[1]),a2=new T.Color(col(B.c2)),w=new T.Color(0xe8e8ea),dk=new T.Color(0x20232b),mn=new T.Color(.03,.03,.035);
  crowd.forEach(im=>{im.userData.L.forEach((s,i)=>{const r=s[6],L=s[8]?[a1,a2]:[c1,c2],c=(r<.5?L[0]:r<.72?L[1]:r<.87?w:dk).clone();c.r=Math.max(c.r,mn.r);c.g=Math.max(c.g,mn.g);c.b=Math.max(c.b,mn.b);im.setColorAt(i,c.multiplyScalar(.75+s[7]*.35))});im.instanceColor.needsUpdate=true});
  const sc=c1.clone().multiplyScalar(.55);sc.r=Math.max(sc.r,.05);sc.g=Math.max(sc.g,.05);sc.b=Math.max(sc.b,.06);seatM.color.copy(sc);rimM.color.copy(sc);rimM.emissive.copy(c1).multiplyScalar(.25);glowM.color.copy(lum(c1)>.18?c1:c2).multiplyScalar(2.4).addScalar(.12);cfM.color.copy(c1);
  flagT.draw((c,W,H)=>{c.fillStyle=col(A.c1);c.fillRect(0,0,W,H);c.fillStyle=col(A.c2);c.fillRect(0,H/3,W,H/3)});
  const rn=wx.w==3||wx.w==4,sn=wx.w==6;rain.visible=rn||sn;RU.sp.value=sn?1.7:13;RU.ln.value=sn?.05:.42;RU.al.value=sn?.75:wx.w==4?.24:.14;U.wet.value=rn||wx.p==4||wx.p==5?1:0;pitchMat.envMapIntensity=U.wet.value?.5:0;U.snow.value=wx.p==6?1:0;API.fog=wx.w==7?.011:wx.w==4?.005:rn||sn?.0036:.0022}
 for(let j=0;j<22;j++){const s=j<11?0:1,nm=LV.nm0[j]||'',no=String(LV.no[s][j%11]??''),q=nm+'|'+no;if(figs[j].key===q)continue;figs[j].key=q;dress(figs[j],s,nm,no,j%11==0)}
 for(let j=25;j<27;j++)if(figs[j].key!=='m'){const F=figs[j];F.key='m';shirt(F,'#f4f6fa','#e0462f','#e0462f','+','SAĞLIK');setc(F,{0:SK[j%3],1:HR[j%3],3:'#b3261a',4:'#f4f6fa',5:'#1b1d24',6:'#e9e6e2',7:'#120d0b',8:'#6e2f2a',9:'#e0462f',10:'#7fd3ff',11:SK[j%3]});F.hv.value=j%2?1:3}
 for(let j=22;j<25;j++)if(figs[j].key!=='r'){const F=figs[j];F.key='r';shirt(F,'#15171c','#ffe14d','#15171c','','');setc(F,{0:SK[j%3],1:HR[j%2],3:'#15171c',4:'#15171c',5:'#0c0c0c',6:'#e9e6e2',7:'#120d0b',8:'#6e2f2a',9:'#15171c',10:SK[j%3],11:SK[j%3]});F.hv.value=1}
 const sc=LV.sc.join('-');if(sc!==lastSc){lastSc=sc;scrT.draw((c,W,H)=>{c.fillStyle='#0a1124';c.fillRect(0,0,W,H);c.fillStyle=k[0];c.fillRect(0,0,W/2,56);c.fillStyle=k[1];c.fillRect(W/2,0,W/2,56);c.textAlign='center';c.textBaseline='alphabetic';font(c,34);c.fillStyle=lvInk(k[0]);c.fillText(LV.cd3[0],W/4,41);c.fillStyle=lvInk(k[1]);c.fillText(LV.cd3[1],W*.75,41);c.fillStyle='#fff';font(c,165);c.fillText(LV.sc[0]+' - '+LV.sc[1],W/2,215)})}
 const jy=performance.now()-joyT<9000,lk=setup+(jy?joyS:'');if(lk!==kits.l){kits.l=lk;if(jy)ledDraw('GOOOOOOOOOL!',LV.kc[joyS],lvInk(LV.kc[joyS]));else ledDraw(LV.TM[0].name.toLocaleUpperCase('tr'),col(LV.TM[0].c1),lvInk(col(LV.TM[0].c1)))}}
function mood(m,d,f,dt,rep){const lead=Math.sign(LV.sc[0]-LV.sc[1]),b=ballAt(m,d,f),h1=LV.hh!=2,home=h1?1:-1,th=ss(18,46,b.x*home)*(LV.big||LV.cut?0:1),ta=ss(18,46,-b.x*home)*(LV.big||LV.cut?0:1);let H=.07+(lead>0?.24:0)+th*.16,A=.07+(lead<0?.3:0)+ta*.16;const g=goalAt(d,f);if(g&&f>g.f&&!LV.cut||rep){const s=(g||rep).s;if(s==0){H=1;A=0}else{A=1;H=0}if(!rep&&f<g.f+6&&performance.now()-joyT>12000){joyT=performance.now();joyS=g.s;U.cx.value=g.dr}}
 const k=1-Math.exp(-dt*3.2);U.home.value+=(H-U.home.value)*k;U.away.value+=(A-U.away.value)*k;U.conf.value=joyS==0?(performance.now()-joyT)/1000-.3:-1}
function extras(){/* 2D ekrandaki taraftar ifadeleri ve su şişeleri */const C=LV.cr;emo.forEach(s=>s.visible=false);bott.forEach(s=>s.visible=false);if(!C)return;C.em.slice(0,emo.length).forEach((z,i)=>{if(!farSeats.length)return;if(!z.q){const a=clamp(z.f.x/520,.02,.98)*farSeats.length|0;z.q=farSeats[clamp(a+((i*37)%60)-30,0,farSeats.length-1)]}const s=emo[i],u=z.t/z.d,t=emTex(z.ch);if(s.material.map!==t){s.material.map=t;s.material.needsUpdate=true}s.visible=true;s.material.opacity=u<.15?u/.15:u>.75?(1-u)/.25:1;s.position.set(z.q[0],z.q[1]+2+u*.7,z.q[2]+.6);s.scale.set(1.7,1.7,1)});
 C.bt.slice(0,4).forEach((b,i)=>{const u=Math.min(1,b.t/.7),x=lerp(b.x0,b.x1,u),y=lerp(b.y0,b.y1,u),s=bott[i];s.visible=true;s.position.set((x-24)/472*105-52.5,.06+Math.sin(u*Math.PI)*3+(1-u)*2,(y-24)/252*68-34);s.rotation.set(u<1?b.t*b.a*3:Math.PI/2,b.a,0)})}

/* geçerli kareyi ve kamerayı seçer, çizer. O: {P,big,w} */
function draw(){if(API.dead)return false;const m=LV.m;if(!m||!m.F||!m.F.length||LV.fa==null)return false;fit();const now=performance.now(),dt=clamp((now-last)/1000,.001,.1);const raw=now-last;last=now;U.rt.value+=dt;const d=prep(m),h2=LV.hh==2,Pz=LV.P||{},S=Pz.s||{};let f=LV.fa+LV.u,cam,mode='tv',rep=null,ru=0;f=clamp(f,0,d.n-1);
 kits();
 if(Pz.k=='rp'&&S.g!=null){rep=d.goals.find(g=>Math.abs(g.f-S.g)<3)||null;if(rep){const u=clamp(Pz.u),p=u<.52?0:1;ru=p?(u-.52)/.48:u/.52;const s0=rep.sh?rep.sh.f:rep.f-8;f=p?lerp(Math.max(s0,rep.f-7),rep.f+9,ru):lerp(s0-6,Math.min(rep.f+1,s0+6),ru);cam=camRep(m,d,rep,f,p,ru);mode='rep'+p}}
 const B=ballAt(m,d,f),J=Pz.k=='hd'&&LV.ij&&LV.ij.t!=null?LV.ij:null;IJ=J?{q:J.q,of:ijOff()}:null;let inj=null;
 if(J){/* sahne duruşları aşağıda kurulur */cam=[V(0,5,9),V(0,0,0),44];mode='inj'}
 if(!cam){const w0=LV.big&&LV.w3<0?-LV.w3:0;if(w0){cam=camIntro(w0);mode='air'}
  else if(LV.big&&LV.ph==1){cam=air(now/1000%600);mode='air'}
  else{let c=null;for(const q of d.cams)if(f>=q.a&&f<q.b&&(!c||q.t=='shot'||c.t!='shot'&&q.a>c.a))c=q;if(c&&S.k=='pl'&&c.b<(S.a||0)+3)c=null;if(LV.cut)c=null;if(LV.fin&&!LV.cut&&!c){cam=camTV(m,d,f);const o=air(now/1000%600);cam=cam&&o;mode='air'}else if(!c)cam=camTV(m,d,f);else{mode=c.t+c.a;cam=c.t=='ko'?KO():c.t=='shot'?camShot(m,d,f,c):c.t=='fans'?camFans(c,f):c.t=='joy'?camJoy(m,d,f,c):camCard(m,f,c)}}}
 for(let j=0;j<22;j++)posePlayer(m,d,j,f,J?V(J.x-52.5,0,J.y-34):B);if(J){inj=injScene(J);cam=camInj(J,inj);/* kamerayla sakat oyuncu arasında duranları gizle */const c0=cam[0],dx=inj.ix-c0.x,dz=inj.iz-c0.z,L=Math.hypot(dx,dz)||1;for(let j=0;j<23;j++){if(j===J.p||!figs[j].m.visible)continue;const p=figs[j].m.position,t=((p.x-c0.x)*dx+(p.z-c0.z)*dz)/L,o=Math.abs((p.x-c0.x)*dz-(p.z-c0.z)*dx)/L;if(t>-.6&&t<L-1.2&&o<1.7)figs[j].m.visible=false}
  /* seçim paneli sağı kaplıyorsa sahneyi sola kaydır */if(M3.f&&document.querySelector('#l3i>#ijp.on')){const q=cam[1].clone().sub(c0),n=V(-q.z,0,q.x).normalize();cam[1]=cam[1].clone().addScaledVector(n,1.7)}}else{figs[25].m.visible=figs[26].m.visible=figs[27].m.visible=stre.visible=bag.visible=false}poseRef(m,d,f,B);poseLines(m,f,B,h2,LV.fl&&(LV.clk||0)<LV.fl.u?LV.fl.a:0);netAt(d,f);
 const ho=J?null:d.holds.find(h=>f>=h[0]&&f<h[1]);let bp=B;if(ho){const o=m.FO[Math.floor(f)];if(o>=0&&figs[o].m.visible){const F=figs[o].m;bp=V(F.position.x+Math.sin(F.rotation.y)*.36,1.13,F.position.z+Math.cos(F.rotation.y)*.36)}}
 const tw=J?-1:d.th.findIndex(a=>near(a,f,12,0)!=null);if(tw>=0&&figs[tw].m.visible){const F=figs[tw].m;bp=V(F.position.x+Math.sin(F.rotation.y)*.05,1.98,F.position.z+Math.cos(F.rotation.y)*.05)}
 if(lastBall){const v=bp.clone().sub(lastBall),l=v.length();if(l>1e-4&&l<4){const ax=V(v.z,0,-v.x);if(ax.lengthSq()>1e-9)ball.rotateOnWorldAxis(ax.normalize(),clamp(l/.115,0,1.1))}}lastBall=bp.clone();ball.position.copy(bp);const wide=mode=='tv'||mode=='air';ball.scale.setScalar(wide?1.45:1);
 mood(m,d,f,dt,rep);extras();
 camera.position.copy(cam[0]);camera.position.y=Math.max(.35,camera.position.y);if(mode=='air'||wide){}else{camera.position.x+=Math.sin(U.rt.value*1.7)*.02;camera.position.y+=Math.sin(U.rt.value*2.3)*.015}
 if(camera.fov!==cam[2]){camera.fov=cam[2];camera.updateProjectionMatrix()}camera.lookAt(cam[1]);
 scene.fog.density=(API.fog||.0022)*(mode=='air'?clamp(1-(camera.position.y-15)/60,.2,1):mode=='tv'?.6:1);
 shadowSize(wide?27:13);const fc=wide?V(clamp(cam[1].x,-42,42),0,cam[1].z):V(cam[1].x,0,cam[1].z);for(const l of suns){l.target.position.copy(fc);l.position.copy(fc).add(l.userData.d)}
 blades.visible=!wide&&Q[qi].gr>0;if(blades.visible){const q=cam[0].clone().lerp(V(cam[1].x,0,cam[1].z),.45);blades.position.set(clamp(Math.round(q.x/3)*3,-46,46),0,clamp(Math.round(q.z/3)*3,-26,26))}
 comp.render(dt);drawHud(m,d,f,mode,wide&&mode!='air');perf(raw);API.mode=mode;return true}
function perf(raw){if(raw>600)return;fpsN++;fpsT+=raw;if(fpsT>2000){const k=fpsN*1000/fpsT;API.fps=Math.round(k);fpsN=fpsT=0;if(k<22){if(++slow>1){slow=0;if(qi>0)setQ(qi-1,1);else if(k<11){API.dead=2}}}else slow=0}}
function drawHud(m,d,f,mode,radar){const w=Math.max(2,cv.clientWidth),h=Math.max(2,cv.clientHeight),pr=Math.min(2,devicePixelRatio||1),pw=Math.round(w*pr),ph=Math.round(h*pr);if(hud.width!==pw||hud.height!==ph){hud.width=pw;hud.height=ph}HW=w<560?460:w<900?600:760;HH=HW*h/w;const c=hx;c.setTransform(pw/HW,0,0,pw/HW,0,0);c.clearRect(0,0,HW,HH);API.W=HW;API.H=HH;
 /* skor tabelası */
 const a=LV.cd3,k=LV.kc,ck=LV.fin?'MS':LV.big&&LV.w3<0?'0′':LV.ph==1&&LV.big?'İY':meMin(LV.clk||0,LV.hh||1);c.textBaseline='middle';font(c,13);let x=12;const y=10,bh=22,cell=(t,W,bg,fg)=>{c.fillStyle=bg;c.fillRect(x,y,W,bh);c.fillStyle=fg;c.textAlign='center';c.fillText(t,x+W/2,y+bh/2+.5);x+=W};cell(a[0],42,k[0],lvInk(k[0]));cell(LV.sc[0]+' - '+LV.sc[1],48,'#fff','#0b0f18');cell(a[1],42,k[1],lvInk(k[1]));cell(ck,48,'rgba(10,14,24,.82)','#fff');
 if(mode.startsWith('rep')){c.fillStyle='#d3142f';c.fillRect(12,38,62,20);c.fillStyle='#fff';font(c,12);c.fillText('TEKRAR',43,48.5)}
 if(LV.big||LV.cut)return;
 const on=LV.own0;if(on>=0&&radar&&figs[on].m.visible){const p=figs[on].m.position.clone().setY(2.35).project(camera);if(p.z<1){const nm=lvSn(LV.nm0[on]||''),X=(p.x+1)/2*HW,Y=(1-p.y)/2*HH;c.font='700 10px "DM Sans",sans-serif';const W=c.measureText(nm).width+10,lx=clamp(X-W/2,3,HW-W-3);c.fillStyle='rgba(0,0,0,.6)';c.beginPath();c.roundRect?c.roundRect(lx,Y-8,W,14,4):c.rect(lx,Y-8,W,14);c.fill();c.fillStyle='#fff';c.textAlign='center';c.fillText(nm,lx+W/2,Y-.5)}}
 if(radar){const W=92,H2=W*68/105,X=HW-W-12,Y=HH-H2-34,A=m.F[clamp(Math.floor(f),0,m.F.length-1)];c.fillStyle='rgba(8,40,22,.62)';c.fillRect(X,Y,W,H2);c.strokeStyle='rgba(255,255,255,.45)';c.lineWidth=.7;c.strokeRect(X,Y,W,H2);c.beginPath();c.moveTo(X+W/2,Y);c.lineTo(X+W/2,Y+H2);c.stroke();for(let j=0;j<22;j++){const px=A[j*2],py=A[j*2+1];if(px!==px)continue;c.beginPath();c.arc(X+px/105*W,Y+py/68*H2,1.9,0,7);c.fillStyle=k[j<11?0:1];c.fill();c.strokeStyle='rgba(255,255,255,.8)';c.lineWidth=.5;c.stroke()}c.beginPath();c.arc(X+clamp(A[44],0,105)/105*W,Y+clamp(A[45],0,68)/68*H2,1.5,0,7);c.fillStyle='#ffe14d';c.fill()}}
setQ(qi);
const API=window.MAC3D={dead:0,el:cv,hud,ctx:hx,W:520,H:300,draw,mode:'',fps:0,quality:i=>i==null?qi:(setQ(i,1),qi),qn:()=>Q[qi].n,prep,info:renderer.info,
 /* tekrar sahnesinin 2D karşılığı */repF:(m,g,u)=>{const G=prep(m).goals.find(q=>Math.abs(q.f-g)<3);if(!G)return g;const s=G.sh?G.sh.f:G.f-8;return lerp(s-6,G.f+3,u)}};
})();
