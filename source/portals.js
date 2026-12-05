import {
  AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, CircleGeometry,
  Color, DoubleSide, Group, InstancedMesh, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, Object3D, OctahedronGeometry, PerspectiveCamera, PointLight,
  Points, PointsMaterial, Scene, ShaderMaterial, TorusGeometry, Vector2, WebGLRenderer
} from "three";

const canvas = document.createElement("canvas");
const gl = canvas.getContext("webgl2", {alpha:true, antialias:true, powerPreference:"low-power"});
if (gl) createWorld();

function createWorld() {
  const renderer = new WebGLRenderer({canvas, context:gl});
  const scene = new Scene();
  const camera = new PerspectiveCamera(37, 1, .1, 40);
  const gate = new Group();
  const resources = new Set();
  const own = value => (resources.add(value), value);
  const accent = new Color("#ff4654");
  const target = accent.clone();
  const renderColor = accent.clone();
  const pointer = new Vector2();
  const pointerTarget = new Vector2();
  const centeredPointer = new Vector2();
  const routeStyles = {
    home: [0.28, 1.25], skills: [-0.25, 1.14], projects: [0.27, 1.02],
    grades: [-0.17, .77], achievements: [0.08, 1.08], thoughts: [0.36, .86], contact: [-0.27, .97]
  };

  scene.add(gate);
  renderer.setClearColor(0, 0);
  const metal = own(new MeshStandardMaterial({
    color:0x382229, metalness:.65, roughness:.4, emissive:accent, emissiveIntensity:.52
  }));
  const edge = own(new MeshBasicMaterial({color:accent, transparent:true, opacity:.76}));
  const thinRing = own(new TorusGeometry(1.42,.011,6,108));
  const mainRing = own(new TorusGeometry(1.57,.069,10,108));
  const inner = new Mesh(thinRing,edge);
  inner.position.z = .07;
  gate.add(new Mesh(mainRing,metal),inner);

  const orbit = new Group();
  const outer = new Mesh(own(new TorusGeometry(1.88,.018,7,112)),edge);
  outer.rotation.x = .34;
  orbit.add(outer);
  gate.add(orbit);

  const shardGeometry = own(new OctahedronGeometry(.15,0));
  const shards = new InstancedMesh(shardGeometry,metal,27);
  const marker = new Object3D();
  for (let i=0;i<27;i++) {
    const angle = i * Math.PI * 2 / 27;
    const radius = i % 3 === 0 ? 1.76 : 1.66;
    marker.position.set(Math.cos(angle)*radius,Math.sin(angle)*radius,Math.sin(i*4)*.21);
    marker.rotation.set(i*.7,angle,-angle);
    marker.scale.set(.56, i%3===0?1.53:.84, .64);
    marker.updateMatrix();
    shards.setMatrixAt(i,marker.matrix);
  }
  orbit.add(shards);

  const portalMaterial = own(new ShaderMaterial({
    transparent:true, depthWrite:false, side:DoubleSide, blending:AdditiveBlending,
    uniforms:{ink:{value:renderColor}, time:{value:0}, surge:{value:0}},
    vertexShader:`
      varying vec2 uvPoint;
      void main(){ uvPoint=uv*2.0-1.0; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }
    `,
    fragmentShader:`
      varying vec2 uvPoint;
      uniform vec3 ink;
      uniform float time;
      uniform float surge;
      void main() {
        float r=length(uvPoint);
        float angle=atan(uvPoint.y,uvPoint.x);
        float trail=sin(angle*9.0+r*26.0-time*1.5+sin(angle*5.0-r*16.0+time)*1.1);
        float filament=pow(0.5+0.5*trail,5.0);
        float corona=exp(-29.0*abs(r-0.93))*(0.38+filament*0.62);
        float haze=filament*smoothstep(0.34,0.80,r)*(1.0-smoothstep(.83,1.0,r));
        float glow=(corona*0.82+haze*0.45)*(1.0-smoothstep(0.95,1.0,r));
        gl_FragColor=vec4(mix(ink,vec3(1.0,.88,.78),corona*.6),glow*(.88+surge*.45));
      }
    `
  }));
  gate.add(new Mesh(own(new CircleGeometry(1.47,90)),portalMaterial));

  const sparkImage = document.createElement("canvas");
  sparkImage.width = sparkImage.height = 32;
  const paint = sparkImage.getContext("2d");
  const glow = paint.createRadialGradient(16,16,0,16,16,16);
  glow.addColorStop(0,"#fff");
  glow.addColorStop(.27,"#fffc");
  glow.addColorStop(1,"#fff0");
  paint.fillStyle=glow;
  paint.fillRect(0,0,32,32);
  const sparkMaterial = own(new PointsMaterial({
    color:accent, map:own(new CanvasTexture(sparkImage)), size:.10, opacity:.76,
    transparent:true, depthWrite:false, blending:AdditiveBlending
  }));
  const sparks = own(new BufferGeometry());
  const vertices = [];
  for(let i=0;i<85;i++){
    const angle = i*2.39996;
    const radius = 1.21 + ((i*17)%43)/32;
    vertices.push(Math.cos(angle)*radius,Math.sin(angle)*radius,Math.sin(i)*1.8);
  }
  sparks.setAttribute("position",new BufferAttribute(new Float32Array(vertices),3));
  const dust = new Points(sparks,sparkMaterial);
  scene.add(dust);
  const key = new PointLight(0xffd4b8,20,12);
  key.position.set(2,3,4);
  const rim = new PointLight(accent,27,12);
  rim.position.set(-3,-1,3);
  scene.add(key,rim);

  let host;
  let visible = false;
  let lost = false;
  let route = "home";
  let clock = 0;
  let lastFrame;
  let surge = 0;
  const listeners = new AbortController();
  const {signal} = listeners;
  const motionOff = () => document.documentElement.dataset.motion === "off";
  const visibility = new IntersectionObserver(entries => {
    visible = entries.some(entry=>entry.isIntersecting);
    syncPlayback();
  });
  const resize = new ResizeObserver(sizeScene);
  const state = new MutationObserver(syncRoute);
  state.observe(document.body,{attributes:true,attributeFilter:["data-world"]});
  state.observe(document.documentElement,{attributes:true,attributeFilter:["data-motion"]});
  document.addEventListener("visibilitychange",syncPlayback,{signal});
  window.addEventListener("pointermove",event=>{
    if(!host || motionOff() || event.pointerType==="touch") return;
    pointerTarget.set(event.clientX/innerWidth*2-1,1-event.clientY/innerHeight*2);
  },{passive:true,signal});
  window.addEventListener("pagehide",event=>{
    renderer.setAnimationLoop(null);
    lastFrame=undefined;
    if(!event.persisted) {
      state.disconnect();
      visibility.disconnect();
      resize.disconnect();
      listeners.abort();
      resources.forEach(resource=>resource.dispose());
      renderer.dispose();
    }
  },{signal});
  window.addEventListener("pageshow",syncPlayback,{signal});
  canvas.addEventListener("webglcontextlost",event=>{
    event.preventDefault();
    lost=true;
    if(host) delete host.dataset.ready;
    syncPlayback();
  },{signal});
  canvas.addEventListener("webglcontextrestored",()=>{
    lost=false;
    if(host) host.dataset.ready="";
    sizeScene();
    syncPlayback();
  },{signal});

  function syncRoute(){
    const nextRoute = document.body.dataset.world;
    const next = document.getElementById(nextRoute)?.querySelector(".depth-host");
    if(!next) return;
    if(next!==host){
      if(host) delete host.dataset.ready;
      visibility.disconnect();
      resize.disconnect();
      host=next;
      route=nextRoute;
      host.append(canvas);
      visible=true;
      visibility.observe(host);
      resize.observe(host);
      target.set(getComputedStyle(document.body).getPropertyValue("--accent").trim());
      surge=1;
      if(!lost) host.dataset.ready="";
      sizeScene();
    }
    syncPlayback();
  }

  function sizeScene(){
    if(!host || lost) return;
    const {clientWidth:width,clientHeight:height}=host;
    if(!width || !height) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio,width<540?1.25:1.5));
    renderer.setSize(width,height,false);
    camera.aspect=width/height;
    camera.updateProjectionMatrix();
    draw(0);
  }

  function syncPlayback(){
    const canAnimate=host && visible && !lost && !document.hidden && !motionOff();
    lastFrame=undefined;
    renderer.setAnimationLoop(canAnimate?frame:null);
    if(!canAnimate && host && visible && !lost && !document.hidden) draw(0);
  }

  function frame(now){
    const dt=lastFrame===undefined?0:Math.min((now-lastFrame)/1000,.05);
    lastFrame=now;
    draw(dt);
  }

  function draw(dt){
    if(lost) return;
    const paused=motionOff();
    clock+=dt;
    const easing=paused || dt===0 ? 1 : 1-Math.exp(-dt*5);
    renderColor.lerp(target,easing);
    pointer.lerp(paused?centeredPointer:pointerTarget,easing);
    edge.color.copy(renderColor);
    metal.emissive.copy(renderColor);
    sparkMaterial.color.copy(renderColor);
    rim.color.copy(renderColor);
    const elapsed=paused?0:clock;
    surge=paused?0:Math.max(0,surge-dt*2.2);
    const [angle,scale]=routeStyles[route]||routeStyles.home;
    const travel=paused?0:Math.min(1,scrollY/Math.max(innerHeight,1));
    gate.rotation.set(-.14+pointer.y*.12+travel*.13,angle+pointer.x*.19,Math.sin(elapsed*.34)*.055);
    gate.position.set(route==="home"?.47:0, route==="home"?.10:0, 0);
    gate.scale.setScalar(scale*(1+surge*.055));
    orbit.rotation.z=elapsed*.23+travel*.18;
    dust.position.copy(gate.position);
    dust.rotation.z=-elapsed*.045;
    dust.rotation.y=elapsed*.09;
    portalMaterial.uniforms.time.value=elapsed;
    portalMaterial.uniforms.surge.value=surge;
    camera.position.set(pointer.x*.24,pointer.y*.16,Math.max(7.15,6.1/camera.aspect)+travel*.35);
    camera.lookAt(0,0,0);
    renderer.render(scene,camera);
  }
  syncRoute();
}
