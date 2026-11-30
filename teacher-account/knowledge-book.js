// 3D scene adapted from the supplied “Bilim AI — Книга знаний” HTML.
async function start() {
  const canvas = document.getElementById('knowledge-book');
  const context = canvas.getContext('webgl2', {alpha: true, antialias: true});
  if (!context) return;

  const [THREE, {RoomEnvironment}] = await Promise.all([
    import('./vendor/three/three.module.min.js'), import('./vendor/three/RoomEnvironment.js')
  ]);
  const stage = canvas.parentElement;
  const illustration = stage.parentElement;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const {clamp, lerp, smoothstep} = THREE.MathUtils;
  const reverse = Math.PI;
  const width = 2.10;
  const length = 2.90;
  const hingeHeight = .303;
  const cycle = 3.5;
  const openingDuration = 1.55;
  const pageStart = 3.5;
  const purple = new THREE.Color('#6f45ff');
  const cyan = new THREE.Color('#24bfd6');
  const studio = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(33, 1, 0.1, 90);
  const renderer = new THREE.WebGLRenderer({canvas, context, alpha: true, antialias: true});
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const room = new RoomEnvironment();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const reflection = pmrem.fromScene(room, 0.055);
  studio.environment = reflection.texture;
  studio.environmentIntensity = 0.74;
  room.dispose();
  pmrem.dispose();

  function directional(color, intensity, x, y, z) {
    const light = new THREE.DirectionalLight(color, intensity);
    light.position.set(x, y, z);
    studio.add(light);
    return light;
  }

  const key = directional('#f1eaff', 1.95, 0.5, 7, 4);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, {left:-4,right:4,top:4,bottom:-4,far:17});
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.normalBias = 0.025;
  key.shadow.radius = 4;
  directional('#24bfd6', 2.7, 4, 3, -3);
  directional('#965cff', 2.2, -5, 2, 0);

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(28,28), new THREE.ShadowMaterial({color:'#10091d', opacity:0.33}));
  floor.rotation.x = -reverse / 2;
  floor.position.y = -0.39;
  floor.receiveShadow = true;
  studio.add(floor);

  const parallax = new THREE.Group();
  const book = new THREE.Group();
  const left = new THREE.Group();
  const right = new THREE.Group();
  studio.add(parallax);
  parallax.add(book);
  book.add(left,right);

  function roundedSlab(w, l, thickness, radius, bevel) {
    const x = -w / 2;
    const y = -l / 2;
    const outline = new THREE.Shape();
    outline.moveTo(x+radius,y);
    outline.lineTo(x+w-radius,y);
    outline.quadraticCurveTo(x+w,y,x+w,y+radius);
    outline.lineTo(x+w,y+l-radius);
    outline.quadraticCurveTo(x+w,y+l,x+w-radius,y+l);
    outline.lineTo(x+radius,y+l);
    outline.quadraticCurveTo(x,y+l,x,y+l-radius);
    outline.lineTo(x,y+radius);
    outline.quadraticCurveTo(x,y,x+radius,y);
    return new THREE.ExtrudeGeometry(outline,{
      depth:thickness, bevelEnabled:true, bevelSize:bevel, bevelThickness:bevel,
      bevelSegments:3, curveSegments:8, steps:1
    }).rotateX(-reverse / 2);
  }

  function mesh(parent, geometry, material, x=0, y=0, z=0) {
    const result = new THREE.Mesh(geometry,material);
    result.position.set(x,y,z);
    parent.add(result);
    return result;
  }

  const metal = new THREE.MeshPhysicalMaterial({
    vertexColors:true, metalness:.76, roughness:.29, clearcoat:.7, clearcoatRoughness:.16,
    emissive:'#512bc3', emissiveIntensity:.15
  });
  const lamination = new THREE.MeshPhysicalMaterial({
    vertexColors:true, metalness:.13, transmission:.48, thickness:.15, roughness:.31,
    ior:1.46, clearcoat:.7, emissive:'#4329a7', emissiveIntensity:.20
  });

  for (const [side,sign] of [[left,-1],[right,1]]) {
    for (const [slabWidth,slabLength,thickness,bevel,material,y] of [
      [2.24,3.19,.105,.048,metal,-.165],
      [2.20,3.16,.038,.035,lamination,-.057],
      [2.23,3.18,.012,.025,metal,-.09]
    ]) {
      const geometry = roundedSlab(slabWidth,slabLength,thickness,.18,bevel);
      const positions = geometry.attributes.position;
      const colors = new Float32Array(positions.count*3);
      const color = new THREE.Color();
      for(let i=0;i<positions.count;i++){
        const gradient = clamp((positions.getX(i)+sign*1.14+2.5)/5 + positions.getZ(i)*.09,0,1);
        color.copy(purple).lerp(cyan,gradient);
        color.toArray(colors,i*3);
      }
      geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));
      const cover = mesh(side,geometry,material,sign*1.16,y);
      cover.castShadow = material === metal;
      cover.receiveShadow = true;
    }
  }
  // The case spine follows both boards and closes the gap between them.
  const spineSteps = 32;
  const spineGeometry = new THREE.BufferGeometry();
  const spinePositions = new THREE.BufferAttribute(new Float32Array((spineSteps+1)*4*3),3);
  spinePositions.setUsage(THREE.DynamicDrawUsage);
  spineGeometry.setAttribute('position',spinePositions);
  const spineIndices = [];
  for(let i=0;i<spineSteps;i++) {
    for(let edge=0;edge<4;edge++) {
      const next=(edge+1)%4;
      const a=i*4+edge;
      const b=i*4+next;
      spineIndices.push(a,b,a+4,b,b+4,a+4);
    }
  }
  spineGeometry.setIndex(spineIndices);
  const spine = mesh(book,spineGeometry,new THREE.MeshPhysicalMaterial({
    color:'#6741db', metalness:.46, roughness:.38, clearcoat:.55,
    emissive:'#4327a8', emissiveIntensity:.12, side:THREE.DoubleSide
  }));
  spine.frustumCulled = false;
  spine.castShadow = true;
  spine.receiveShadow = true;
  const spineCurve = new THREE.CubicBezierCurve(
    new THREE.Vector2(-.113,-.127),new THREE.Vector2(),new THREE.Vector2(),new THREE.Vector2()
  );
  const spinePoint = new THREE.Vector2();

  function openBinding(angle) {
    const sin=Math.sin(angle);
    const cos=Math.cos(angle);
    right.rotation.z=angle;
    right.position.set(hingeHeight*sin,hingeHeight*(1-cos),0);

    // Anchor the spine inside the covers so the seam stays closed through the fold.
    const anchorX=.113;
    const anchorY=-.127;
    spineCurve.v3.set(
      right.position.x+anchorX*cos-anchorY*sin,
      right.position.y+anchorX*sin+anchorY*cos
    );
    const fold=(1-cos)/2;
    const handle=lerp(.077,.255,fold)+.11*sin;
    spineCurve.v1.set(spineCurve.v0.x+handle,spineCurve.v0.y-.065*sin);
    spineCurve.v2.set(spineCurve.v3.x-handle*cos,spineCurve.v3.y-handle*sin);
    for(let i=0;i<=spineSteps;i++) {
      const u=i/spineSteps;
      spineCurve.getPoint(u,spinePoint);
      const tangent=spineCurve.getTangent(u);
      const edgeTaper=Math.sin(u*Math.PI);
      const thickness=lerp(.035,.023,edgeTaper);
      const z=1.55-.045*edgeTaper;
      const offsetX=tangent.y*thickness;
      const offsetY=-tangent.x*thickness;
      const base=i*4;
      spinePositions.setXYZ(base,spinePoint.x,spinePoint.y,-z);
      spinePositions.setXYZ(base+1,spinePoint.x,spinePoint.y,z);
      spinePositions.setXYZ(base+2,spinePoint.x+offsetX,spinePoint.y+offsetY,z);
      spinePositions.setXYZ(base+3,spinePoint.x+offsetX,spinePoint.y+offsetY,-z);
    }
    spinePositions.needsUpdate=true;
    spineGeometry.computeVertexNormals();
  }

  function textureForPage(variant, luminous) {
    const textureCanvas = document.createElement('canvas');
    textureCanvas.width = textureCanvas.height = 512;
    const ctx = textureCanvas.getContext('2d');
    const gradient = ctx.createLinearGradient(0,0,512,200);
    gradient.addColorStop(0,'#9c8ec3');
    gradient.addColorStop(.21,'#c4b9df');
    gradient.addColorStop(.76,'#d5cbe9');
    gradient.addColorStop(1,'#b1c8df');
    ctx.fillStyle = luminous ? '#000' : gradient;
    ctx.fillRect(0,0,512,512);

    const accent = luminous ? '#06475c' : '#305477';
    const secondary = luminous ? '#2c1266' : '#563987';
    const fine = luminous ? '#081533' : '#8c79b1';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = fine;
    ctx.lineWidth = 1.4;
    ctx.strokeRect(43,35,426,442);
    ctx.strokeRect(56,47,400,418);
    for (let i=0;i<7;i++) {
      const y=144+i*41+(variant%3)*5;
      const flip=(i+variant)%2;
      const end=340+(i*23+variant*53)%90;
      ctx.beginPath();
      ctx.moveTo(80,y);
      ctx.lineTo(115+i*8,y);
      ctx.lineTo(130+i*8,y+(flip?12:-12));
      ctx.lineTo(end-19,y+(flip?12:-12));
      ctx.lineTo(end,y);
      ctx.strokeStyle = flip ? accent : secondary;
      ctx.lineWidth = i%3===0 ? 3.1 : 1.65;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(end+6,y,3.5,0,Math.PI*2);
      ctx.stroke();
      ctx.fillStyle = fine;
      for(let k=0;k<4;k++) ctx.fillRect(85+k*12,y+8,4+(k%2)*2,2);
    }
    ctx.strokeStyle = secondary;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(96,68);ctx.lineTo(115,86);ctx.lineTo(96,104);ctx.lineTo(77,86);ctx.closePath();ctx.stroke();
    ctx.beginPath();ctx.arc(96,86,7,0,Math.PI*2);ctx.stroke();
    ctx.font = '600 18px monospace';
    ctx.fillStyle = accent;
    ctx.fillText(['BILIM / AI','NEURAL / MAP','DATA / FIELD'][variant],131,93);
    ctx.font = '12px monospace';
    ctx.fillText('BILIM AI  /  0'+(variant+1),78,448);
    const texture = new THREE.CanvasTexture(textureCanvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = Math.min(8,renderer.capabilities.getMaxAnisotropy());
    return texture;
  }

  const paper = ['#d7ceef','#c4b9e1','#e9e2fb','#b6aacd'].map(color =>
    new THREE.MeshPhysicalMaterial({color,roughness:.76,side:THREE.DoubleSide,envMapIntensity:.55})
  );
  const maps = [0,1,2].map(index => [textureForPage(index,false),textureForPage(index,true)]);
  const leafMaterial = () => new THREE.MeshPhysicalMaterial({
    color:'#eee8ff',roughness:.48,clearcoat:.27,side:THREE.DoubleSide,
    map:maps[0][0],emissiveMap:maps[0][1],emissive:'#e6ddff',emissiveIntensity:.9,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1
  });
  function pageDepth(u) {
    return .072*Math.sin(u*Math.PI)-.038*Math.exp(-u*10);
  }

  function leafGeometry(sign, moving=false, trim=0) {
    const w = width-trim;
    const l = length-trim;
    const geometry = new THREE.PlaneGeometry(w,l,moving?36:16,moving?16:4).rotateX(-reverse/2);
    const positions = geometry.attributes.position;
    for(let i=0;i<positions.count;i++) {
      const u=(positions.getX(i)+w/2)/w;
      const z=positions.getZ(i);
      const round=Math.pow(Math.abs(z)/(l/2),14)*Math.pow(u,16)*.105;
      positions.setXYZ(i,sign*(.058+u*w-round),pageDepth(u),z*(1-round*.60));
    }
    if(sign<0) {
      const indices = geometry.index;
      for(let i=0;i<indices.count;i+=3){
        const first = indices.getX(i);
        indices.setX(i,indices.getX(i+1));
        indices.setX(i+1,first);
      }
      const uv=geometry.attributes.uv;
      for(let i=0;i<uv.count;i++) uv.setX(i,1-uv.getX(i));
    }
    geometry.computeVertexNormals();
    return geometry;
  }

  function stack(parent, sign) {
    const sheets = Array.from({length:15},(_,i) =>
      mesh(parent, leafGeometry(sign,false,.024 + .023*Math.sin(i*3.9)),paper[i%paper.length])
    );
    const top = mesh(parent,leafGeometry(sign),leafMaterial());
    top.receiveShadow = true;
    top.castShadow = true;
    return {sheets, top};
  }
  const leftStack = stack(left,-1);
  const rightStack = stack(right,1);
  const turnGeometry = leafGeometry(1,true);
  turnGeometry.attributes.position.setUsage(THREE.DynamicDrawUsage);
  const flatTurn = turnGeometry.attributes.position.array.slice();

  const turning = mesh(book,turnGeometry,leafMaterial());
  turning.material.side = THREE.FrontSide;
  turning.frustumCulled = false;
  turning.castShadow = true;
  turning.receiveShadow = true;
  const reverseGeometry = turnGeometry.clone();
  reverseGeometry.setAttribute('position',turnGeometry.attributes.position);
  reverseGeometry.setAttribute('normal',turnGeometry.attributes.normal);
  const reverseUV = reverseGeometry.attributes.uv;
  for(let i=0;i<reverseUV.count;i++) reverseUV.setX(i,1-reverseUV.getX(i));
  const turningBack = mesh(turning,reverseGeometry,leafMaterial());
  turningBack.material.side = THREE.BackSide;
  turningBack.frustumCulled = false;
  turningBack.receiveShadow = true;

  function stylePage(page, index) {
    const [map, emissiveMap] = maps[index % maps.length];
    page.material.map = map;
    page.material.emissiveMap = emissiveMap;
  }

  function layoutStack({sheets,top}, elevation) {
    for(let i=0;i<sheets.length;i++) sheets[i].position.y = lerp(-.005,elevation-.012,i/(sheets.length-1));
    top.position.y=elevation;
  }

  function pageElevation(count) {
    const transfer=.071*(1-Math.exp(-count*.068));
    return [.207+transfer,.249-transfer];
  }

  const glowCanvas = document.createElement('canvas');
  glowCanvas.width = glowCanvas.height = 96;
  const glowContext = glowCanvas.getContext('2d');
  const glowGradient = glowContext.createRadialGradient(48,48,0,48,48,48);
  glowGradient.addColorStop(0,'rgba(255,255,255,1)');
  glowGradient.addColorStop(.13,'rgba(255,255,255,.94)');
  glowGradient.addColorStop(.31,'rgba(255,255,255,.34)');
  glowGradient.addColorStop(.61,'rgba(255,255,255,.09)');
  glowGradient.addColorStop(1,'rgba(255,255,255,0)');
  glowContext.fillStyle = glowGradient;
  glowContext.fillRect(0,0,96,96);
  const glowMap = new THREE.CanvasTexture(glowCanvas);

  function halo(parent,color,size,opacity) {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map:glowMap,color,opacity,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false
    }));
    sprite.scale.setScalar(size);
    parent.add(sprite);
    return sprite;
  }

  const intelligence = new THREE.Group();
  const crystal = new THREE.Group();
  parallax.add(intelligence);
  intelligence.add(crystal);
  const coreGeometry = new THREE.IcosahedronGeometry(.68,0);
  mesh(crystal,coreGeometry,new THREE.MeshPhysicalMaterial({
    color:'#a78aff',transmission:.9,roughness:.1,ior:1.5,thickness:1.16,
    attenuationColor:'#8f69ff',attenuationDistance:1.6,dispersion:.19,
    metalness:0,clearcoat:1,envMapIntensity:1.8,emissive:'#371498',emissiveIntensity:.24
  }));
  const inner = mesh(crystal,new THREE.IcosahedronGeometry(.31),new THREE.MeshPhysicalMaterial({
    color:'#e7dbff',emissive:'#8b59ff',emissiveIntensity:1.28,metalness:.25,roughness:.27
  }));
  crystal.add(new THREE.LineSegments(new THREE.EdgesGeometry(coreGeometry),new THREE.LineBasicMaterial({
    color:'#c8b9ff',transparent:true,opacity:.56,blending:THREE.AdditiveBlending,depthWrite:false
  })));
  halo(intelligence,'#965cff',2.15,.37);

  const nodeColors = ['#24bfd6','#ffffff','#965cff'];
  const beadGeometry = new THREE.SphereGeometry(.046,12,8);
  const nodeMaterials = nodeColors.map(color =>
    new THREE.MeshBasicMaterial({color,toneMapped:false})
  );
  const network = new THREE.Group();
  intelligence.add(network);
  const nodes = Array.from({length:10},(_,i) => {
    const group = new THREE.Group();
    network.add(group);
    mesh(group,beadGeometry,nodeMaterials[i%3]);
    halo(group,nodeColors[i%3],i%3===1?.37:.43,.82);
    return group;
  });
  const connections = [[0,1],[1,2],[2,3],[3,4],[4,0],[5,6],[6,7],[7,8],[8,9],[9,5],[0,6],[1,7],[2,8],[3,9],[4,5]];
  const curvePoints=24;
  const strandMaterial = new THREE.LineBasicMaterial({
    color:'#aa8eff',transparent:true,opacity:.53,depthWrite:false,blending:THREE.AdditiveBlending
  });
  const strands = connections.map(([from,to]) => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.BufferAttribute(new Float32Array(curvePoints*3),3).setUsage(THREE.DynamicDrawUsage));
    const line = new THREE.Line(geometry,strandMaterial);
    line.frustumCulled=false;
    network.add(line);
    return {from,to,positions:geometry.attributes.position};
  });
  const bezier = new THREE.CubicBezierCurve3(new THREE.Vector3(),new THREE.Vector3(),new THREE.Vector3(),new THREE.Vector3());
  const point = new THREE.Vector3();

  const sparks = Array.from({length:52},(_,i) => ({
    phase:(i*.61803398875)%1, angle:i*2.39996323, radius:.55+((i*37)%51)/34, speed:.082+(i%9)*.006
  }));
  const sparkGeometry = new THREE.BufferGeometry();
  const sparkPositions = new THREE.BufferAttribute(new Float32Array(sparks.length*3),3).setUsage(THREE.DynamicDrawUsage);
  const sparkColors = new THREE.BufferAttribute(new Float32Array(sparks.length*3),3).setUsage(THREE.DynamicDrawUsage);
  sparkGeometry.setAttribute('position',sparkPositions);
  sparkGeometry.setAttribute('color',sparkColors);
  const dust = new THREE.Points(sparkGeometry,new THREE.PointsMaterial({
    map:glowMap,vertexColors:true,size:.16,sizeAttenuation:true,transparent:true,
    blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false
  }));
  dust.frustumCulled=false;
  parallax.add(dust);
  const sparkPalette=nodeColors.map(color=>new THREE.Color(color));

  function updateIntelligence(time, reveal) {
    intelligence.visible=reveal>.002;
    dust.visible=reveal>.15;
    intelligence.position.y=2.77+.105*Math.sin(time*1.58);
    intelligence.position.z=-.15;
    intelligence.scale.setScalar(reveal);
    crystal.rotation.set(.25+time*.43,.46+time*.57,.11+time*.17);
    inner.rotation.set(time*.6,-time*.7,.08);
    for(let i=0;i<nodes.length;i++) {
      const angle=i*reverse*2/5+time*(i<5?.42:-.32)+(i<5?0:.37);
      const radius=i<5?1.49:1.17;
      nodes[i].position.set(
        Math.cos(angle)*radius,
        (i<5?-.19:.29)+Math.sin(angle)*.43,
        Math.sin(angle)*(i<5?1.01:.84)
      );
    }
    for(const {from,to,positions} of strands) {
      bezier.v0.copy(nodes[from].position);
      bezier.v3.copy(nodes[to].position);
      bezier.v1.copy(bezier.v0).multiplyScalar(1.21);
      bezier.v2.copy(bezier.v3).multiplyScalar(1.21);
      for(let i=0;i<curvePoints;i++){
        bezier.getPoint(i/(curvePoints-1),point);
        positions.setXYZ(i,point.x,point.y,point.z);
      }
      positions.needsUpdate=true;
    }
    for(let i=0;i<sparks.length;i++) {
      const {phase,angle,radius,speed}=sparks[i];
      const height=(phase+time*speed)%1;
      const rotation=angle+time*.17+height*.84;
      const fade=smoothstep(height,0,.16)*(1-smoothstep(height,.68,1))*reveal;
      const color=sparkPalette[i%3];
      sparkPositions.setXYZ(i,Math.cos(rotation)*(radius+height*.43),.15+height*3.45,Math.sin(rotation)*radius*.80);
      sparkColors.setXYZ(i,color.r*fade,color.g*fade,color.b*fade);
    }
    sparkPositions.needsUpdate=true;
    sparkColors.needsUpdate=true;
  }

  const cubic = value => value < .5 ? 4*value**3 : 1-(-2*value+2)**3/2;
  function updateBook(time) {
    const intro=clamp(time/openingDuration,0,1);
    const opening=cubic(smoothstep(intro,.12,.90));
    const unfold=reverse*(1-opening);
    const lift=cubic(intro);
    book.position.set(.90*(1-lift),.62*(1-lift),-2.20*(1-lift));
    book.scale.setScalar(lerp(.50,1,lift));
    book.rotation.set(.16*(1-lift),-.36*(1-lift),-.25*(1-lift));
    openBinding(unfold);
    parallax.position.y=-.075 + .23*(1-lift);

    const current=Math.max(0,time-pageStart);
    const count=Math.floor(current/cycle);
    const phase=current%cycle;
    const duration=1.26;
    const settling=.43;
    const flying=time>=pageStart && phase<duration+settling;
    const [leftBefore,rightBefore]=pageElevation(count);
    const [leftAfter,rightAfter]=pageElevation(count+1);
    const finished=time>=pageStart && phase>=duration+settling;
    layoutStack(leftStack,finished?leftAfter:leftBefore);
    layoutStack(rightStack, time>=pageStart ? lerp(rightBefore,rightAfter,smoothstep(phase,0,.22)) : rightBefore);
    stylePage(leftStack.top,finished ? count+1:count);
    stylePage(rightStack.top,count+(flying||finished?2:1));
    turning.visible=flying;
    if(!flying) return;

    const u=clamp(phase/duration,0,1);
    const springTime=clamp((phase-duration)/settling,0,1);
    const spring=.102*Math.sin(springTime*reverse*2.25)*Math.exp(-4.9*springTime)*(1-springTime);
    const angle=reverse*cubic(u)-spring;
    const flex=Math.sin(reverse*u);
    const rootY=lerp(rightBefore,leftAfter,cubic(u));
    const positions=turnGeometry.attributes.position;
    for(let i=0;i<positions.count;i++) {
      const j=i*3;
      const x=flatTurn[j];
      const y=flatTurn[j+1];
      const z=flatTurn[j+2];
      const fraction=x/width;
      const curl=.50*Math.sin(fraction*reverse*.72)-.19;
      const localAngle=angle+flex*(curl+.12*z);
      positions.setXYZ(i,
        x*Math.cos(localAngle),
        rootY+y+x*Math.sin(localAngle)+.045*flex*Math.sin(fraction*reverse),
        z+.09*flex*fraction*fraction
      );
    }
    positions.needsUpdate=true;
    turnGeometry.computeVertexNormals();

    stylePage(turning,count+1);
    stylePage(turningBack,count+1);
  }

  // Use one half-speed clock for the book, crystal and lighting effects.
  const target = new THREE.Vector2();
  const cursor = new THREE.Vector2();
  let elapsed = reducedMotion.matches?openingDuration:0;
  let lastFrame;
  let frame = 0;
  let aspect = 1;
  let contextLost = false;

  function render(delta=0) {
    if (!reducedMotion.matches) cursor.lerp(target,1-Math.exp(-delta*5.0));
    updateBook(elapsed);
    updateIntelligence(elapsed,smoothstep(elapsed,.63,openingDuration+.28));
    parallax.rotation.x=cursor.y*.045;
    parallax.rotation.z=cursor.x*.043;
    const distance = Math.max(1, 1.14/aspect);
    camera.position.set((4.26+cursor.x*.32)*distance,(4.26-cursor.y*.22)*distance,8.95*distance);
    camera.lookAt(0,1.07,0);
    renderer.render(studio,camera);
  }

  function schedule() {
    if(!frame && !contextLost && !reducedMotion.matches) frame=requestAnimationFrame(tick);
  }

  function tick(now) {
    frame=0;
    const delta=lastFrame===undefined?0:(now-lastFrame)/2000;
    lastFrame=now;
    elapsed+=delta;
    render(delta);
    schedule();
  }

  function stopAnimation() {
    cancelAnimationFrame(frame);
    frame=0;
    lastFrame=undefined;
  }

  function resize() {
    const {width:pixelWidth,height:pixelHeight}=stage.getBoundingClientRect();
    if(!pixelWidth || !pixelHeight || contextLost) return;
    aspect=pixelWidth/pixelHeight;
    camera.aspect=aspect;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(devicePixelRatio,2));
    renderer.setSize(Math.round(pixelWidth),Math.round(pixelHeight),false);
    render();
  }

  stage.addEventListener('pointermove',event=>{
    if(reducedMotion.matches || event.pointerType==='touch') return;
    const rect=stage.getBoundingClientRect();
    target.set((event.clientX-rect.left)/rect.width*2-1,(event.clientY-rect.top)/rect.height*2-1);
  });
  stage.addEventListener('pointerleave',()=>target.set(0,0));
  reducedMotion.addEventListener('change',event=>{
    if(event.matches){
      stopAnimation();
      elapsed=openingDuration;
      cursor.set(0,0);
      target.set(0,0);
      if(!contextLost) render();
    } else {
      schedule();
    }
  });
  canvas.addEventListener('webglcontextlost',event=>{
    event.preventDefault();
    contextLost=true;
    stopAnimation();
    illustration.dataset.knowledgeReady = 'false';
  });
  canvas.addEventListener('webglcontextrestored',()=>{
    contextLost=false;
    resize();
    illustration.dataset.knowledgeReady = 'true';
    schedule();
  });
  document.addEventListener('visibilitychange',()=>{lastFrame=undefined;});

  resize();
  new ResizeObserver(resize).observe(stage);
  illustration.dataset.knowledgeReady = 'true';
  schedule();
}

start().catch(error=>{
  console.warn('Bilim AI: the 3D book could not start.', error);
});
