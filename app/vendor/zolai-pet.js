// Shared classic script. Resolve siblings relative to this script, including file:///android_asset/.
(function (root) {
  'use strict'
  if (root.ZolaiPet) return
  const source = document.currentScript.src
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  let loading
  function assets() {
    if (!loading) loading = Promise.all(['pet-kit.js','pet-data.js'].map(file => new Promise((resolve,reject) => {
      const script = document.createElement('script')
      script.src = new URL(file + new URL(source).search,source).href
      script.onload = resolve
      script.onerror = reject
      document.head.append(script)
    })))
    return loading
  }
  const decode = str => Uint8Array.from(atob(str),c=>c.charCodeAt(0))
  const colors = {
    rosy:0xff80ad, star:0xffc149, cloud:0xe3edff, bean:0xbf835a, puff:0x72acff,
    zozo:0xbc82ff, pumpum:0xff925a, lavi:0xffd9e3, mintu:0x63eabd,
    bubu:0xc98c62, sunny:0xffde67, koko:0xf3ae74, puffy:0xfaf6ff
  }
  const vertex = `
    #include <common>
    #include <skinning_pars_vertex>
    attribute float shell;
    uniform float wind;
    varying vec2 strand;
    varying vec3 n;
    varying float height;
    void main() {
      #include <skinbase_vertex>
      #include <begin_vertex>
      #include <skinning_vertex>
      height = shell;
      strand = uv;
      n = normalMatrix * normal;
      transformed += normal * shell * .117;
      transformed.xy += vec2(wind + .013*sin(34.*uv.y),-.038)*shell*shell;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(transformed,1.);
    }`
  const fragment = `
    uniform sampler2D noiseMap, studio;
    uniform vec3 tint;
    varying vec2 strand;
    varying vec3 n;
    varying float height;
    void main() {
      vec2 seed = texture2D(noiseMap,strand * vec2(2.,1.)).rg;
      if (height > seed.x * .98 + .015) discard;
      vec3 N = normalize(n);
      vec2 uv = vec2(atan(N.x,N.z)*.159155,asin(clamp(N.y,-1.,1.))*.31831)+.5;
      vec4 enc = texture2D(studio,uv);
      vec3 hdr = enc.rgb * enc.a * 8.;
      float rim = pow(1.-max(N.z,0.),2.);
      float back = max(0.,dot(N,vec3(.84,.35,-.3)));
      float key = clamp(dot(N,normalize(vec3(-.5,.74,.65))),0.,1.);
      float density = .55 + .43*height + .36*seed.y;
      vec3 c = tint * density * (.49 + .49*key + .24*hdr);
      c += tint * vec3(1.,.39,.49)*back*.62 + vec3(.26,.19,.22)*rim;
      // Soft halo around the brightest studio lobe, thresholded in linear space.
      c += smoothstep(1.2,5.,hdr.r)*vec3(.21,.14,.1);
      gl_FragColor = vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
  function coat(T, body, id, head, gl2) {
    const count = devicePixelRatio <= 1 || navigator.hardwareConcurrency <= 4 || navigator.deviceMemory <= 4 ? 16 :
      navigator.hardwareConcurrency >= 10 ? 32 : 24
    const layers = new T.InstancedBufferGeometry().copy(body.geometry)
    layers.instanceCount = count
    layers.setAttribute('shell', new T.InstancedBufferAttribute(
      Float32Array.from({length:count},(_,i)=>1-i/(count-1)),1))
    body.geometry.dispose()
    body.geometry = layers
    const bytes = new Uint8Array(256*256*4)
    let seed = 71
    for (let i=0;i<bytes.length;i++) {
      seed = Math.imul(seed,1664525)+1013904223
      bytes[i] = seed >>> 24
    }
    const noise = new T.DataTexture(bytes,256,256)
    noise.wrapS = noise.wrapT = T.RepeatWrapping
    noise.needsUpdate = true
    const map = T.read(decode(root.PetData.ktx))
    const studio = new T.DataTexture(map.levels[0].levelData,map.pixelWidth,map.pixelHeight)
    studio.magFilter = studio.minFilter = T.LinearFilter
    studio.needsUpdate = true
    const uniforms = {
      noiseMap:{value:noise}, studio:{value:studio}, wind:{value:0},
      tint:{value:new T.Color(colors[id] || colors.rosy)}
    }
    // The built-in bone texture lookup uses GLSL 3. On GL1 our two-joint
    // rig only needs the head's local transform relative to the root.
    uniforms.headPose = {value:head.matrix}
    const vertexShader = gl2 ? vertex : vertex
      .replace('#include <skinning_pars_vertex>', 'uniform mat4 headPose;')
      .replace('#include <skinbase_vertex>', '')
      .replace('#include <skinning_vertex>',
        'transformed=mix(position,(headPose*vec4(position,1.)).xyz,skinWeight.y);')
    body.material = new T.ShaderMaterial({uniforms,vertexShader,fragmentShader:fragment})
    return {wind:uniforms.wind,dispose(){ noise.dispose(); studio.dispose() }}
  }
  const clamp = v => Math.min(1,Math.max(-1,v))
  const hobbies = ['code','bible','draw','write','search','translate','sing']
  function classify(text) {
    const rules = [/\b(code|debug|javascript|python|kotlin|html)\b|ကုဒ်/i,
      /bible|psalm|laisiangtho|ကျမ်း/i,/draw|paint|picture|ပုံဆွဲ/i,
      /write|essay|ရေးပေး/i,/search|ရှာပေး/i,/translat|ဘာသာပြန်|teikhia/i,/song|sing|သီချင်း/i]
    const i = rules.findIndex(re=>re.test(text))
    return hobbies[i] || (/^(hi|hello|မင်္ဂလာပါ)\b/i.test(text)?'hello':'think')
  }
  function animator(T, scene, id, gl2) {
    const rig = scene.getObjectByName('Root')
    const head = scene.getObjectByName('Head')
    const fur = coat(T,scene.getObjectByName('Coat'),id,head,gl2)
    const faces = []
    scene.traverse(o=>{
      if (!o.isMesh || o.isSkinnedMesh) return
      const color = /^(Foot|Paw)/.test(o.name) ? colors[id] :
        /^(Eye|Light|Spark)/.test(o.name) ? 0xfffaf6 : /^Mouth/.test(o.name)?0x5b203b:0x321c31
      const Material = /^(Iris|Foot|Paw|Eye)/.test(o.name) ? T.MeshMatcapMaterial : T.MeshBasicMaterial
      o.material = new Material({color,toneMapped:false})
      if (o.morphTargetDictionary) faces.push(o)
    })
    const shadow = new T.Mesh(new T.PlaneGeometry(1.85,.26),new T.ShaderMaterial({
      transparent:true, depthWrite:false,
      vertexShader:'varying vec2 v;void main(){v=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:'varying vec2 v;void main(){gl_FragColor=vec4(.20,.05,.19,.33*exp(-17.*dot(v,v)));}'
    }))
    shadow.position.set(0,-.87,-1.2)
    scene.add(shadow)
    const channels = faces.map(o=>[o,Object.entries(o.morphTargetDictionary),/^(Light|Spark)/.test(o.name)])
    const paws = [scene.getObjectByName('PawL'),scene.getObjectByName('PawR')]
    const state = {}
    let t=0, nextBlink=1+Math.random()*3, stretch=0, velocity=0
    function frame(dt, action, level, point, tap) {
      t += dt
      if (tap) velocity = -2.9
      velocity += (-163*stretch-10*velocity)*dt
      stretch += velocity*dt
      const blend = (k,v,speed=9) => state[k]=(state[k]||0)+(v-(state[k]||0))*(1-Math.exp(-dt*speed))
      const is = (...keys)=>+keys.includes(action)
      const proud = blend('proud',is('jump','proud'))
      const glad = blend('glad',is('hello','happy','done','wake'))
      const sad = blend('sad',is('cry','sad'))
      const listen = blend('listen',is('listen'))
      const sleep = blend('sleep',is('sleepy'),4)
      const focus = blend('focus',is(...hobbies))
      const think = blend('think',is('think'))
      const talk = blend('talk',is('talk','sing'))
      const wave = Math.sin(5*t)
      const hop = (.18*proud+.085*glad)*Math.pow(Math.sin(t*4),2)
      const breath = .017*Math.sin(2.7*t)+stretch-.084*sleep+.04*proud
      rig.scale.set(1-breath*.54,1+breath,1)
      rig.position.y = -.015+hop+breath*.65
      rig.rotation.z = .13*listen-.14*think+wave*(.085*glad+.044*focus+.022*talk)-.09*sleep
      shadow.scale.x = 1-hop
      head.rotation.x = .12*sad+.13*sleep-.08*proud+.055*focus+.022*talk*wave
      head.rotation.y = .067*focus*Math.sin(3*t)+.06*blend('yaw',point.x)
      fur.wind.value = .015*Math.sin(2*t)+.026*velocity-.042*rig.rotation.z
      if (t>nextBlink+.16) nextBlink=t+1.8+Math.random()*4
      const blink = Math.max(sleep,Math.max(0,1-Math.abs(t-nextBlink-.08)/.08))
      const visemes = ['A','E','O','closed','E','A','closed']
      const vowel = visemes[Math.floor(t*7)%visemes.length]
      const weights = {
        blink, horizontal:(1-blink)*blend('x',clamp(point.x+focus*.7*wave+think*.62)),
        vertical:(1-blink)*blend('y',clamp(point.y+think-.65*listen-.5*focus-.67*sad)),
        lift:listen+.76*proud+.38*glad, worry:sad,
        frown:sad
      }
      for (const key of ['A','E','O','closed']) {
        const target = key==='closed' ? (1-talk)*(1-sad)*(1-sleep) : 0
        weights[key]=blend(key,target+(key===vowel?talk*(level || 1):0),23)
      }
      for (const [o,targets,glint] of channels) {
        for (const [key,index] of targets)
          o.morphTargetInfluences[index]=weights[key]
        if (glint) o.visible=blink<.74
      }
      for (const s of [-1,1]) {
        const paw = paws[s<0?0:1]
        paw.position.y = .48*proud+.19*glad+.25*listen+.13*focus*(1+s*wave)
        paw.position.x = -.08*s*listen
      }
    }
    return {frame,dispose:fur.dispose}
  }
  function mount(host,opts={}) {
    const canvas=document.createElement('canvas')
    const point={x:0,y:-.22}
    let action=opts.start || 'idle', level=0, tap=false, paused=false, visible=false
    let dead=false, raf=0, previous=0, renderer, scene, anim, camera, shown=false
    const target=opts.visibilityTarget || host
    const view=new IntersectionObserver(entries=>{ visible=entries[entries.length-1].isIntersecting; schedule() })
    const resize=new ResizeObserver(size)
    function size() {
      if (!renderer) return
      renderer.setPixelRatio(Math.min(2,devicePixelRatio || 1))
      renderer.setSize(Math.max(1,host.clientWidth),Math.max(1,host.clientHeight),false)
    }
    function aim(e) {
      const b=target.getBoundingClientRect()
      point.x=clamp((e.clientX-b.left)/b.width*2-1)
      point.y=clamp(1-(e.clientY-b.top)/b.height*2)
    }
    function reset() {
      const input=opts.input?.getBoundingClientRect()
      const box=target.getBoundingClientRect()
      point.x=input?.width ? clamp((input.left+input.width/2-box.left-box.width/2)/Math.max(1,input.top-box.top)) : 0
      point.y=-.22
    }
    function show(value) {
      if (shown===value) return
      shown=value
      canvas.hidden=!value
      host.classList.toggle('live',value)
      opts.onVisible?.(value)
    }
    function schedule() {
      cancelAnimationFrame(raf)
      previous=0
      if (motion.matches) show(false)
      if (anim && !dead && !motion.matches && !paused && visible && !document.hidden)
        raf=requestAnimationFrame(draw)
    }
    function draw(now) {
      try {
        anim.frame(previous?Math.min(.05,(now-previous)/1000):1/60,action,level,point,tap)
        previous=now
        tap=false
        renderer.render(scene,camera)
        show(true)
        raf=requestAnimationFrame(draw)
      } catch (err) { fail(err) }
    }
    function release() {
      anim?.dispose()
      scene?.traverse(o=>{o.geometry?.dispose();o.material?.dispose();o.skeleton?.dispose()})
      renderer?.dispose()
    }
    function destroy() {
      if (dead) return
      dead=true
      cancelAnimationFrame(raf)
      view.disconnect()
      resize.disconnect()
      document.removeEventListener('visibilitychange',schedule)
      motion.removeListener(schedule)
      target.removeEventListener('pointermove',aim)
      target.removeEventListener('pointerdown',aim)
      target.removeEventListener('pointerleave',reset)
      show(false)
      canvas.remove()
      release()
    }
    function fail(error) { console.warn('Pet static fallback',error?.message); destroy() }
    async function start() {
      if (motion.matches) return
      const options={alpha:true,antialias:devicePixelRatio < 1.5,preserveDrawingBuffer:!!opts.visibilityTarget}
      const context=canvas.getContext('webgl2',options)||canvas.getContext('webgl',options)
      if (!context || (!context.texStorage2D && (!context.getExtension('ANGLE_instanced_arrays') ||
          !context.getExtension('OES_texture_float')))) return
      await assets()
      if (dead) return
      const T=root.PetKit
      const loader=new T.GLTFLoader().setMeshoptDecoder(T.MeshoptDecoder)
      scene=(await loader.parseAsync(decode(root.PetData.glb).buffer,'')).scene
      if (dead) { release(); return }
      renderer=new T.WebGLRenderer({...options,canvas,context})
      renderer.toneMapping=T.ACESFilmicToneMapping
      renderer.outputColorSpace=T.SRGBColorSpace
      renderer.debug.onShaderError=(g,p,v,f)=>{console.warn(g.getProgramInfoLog(p),g.getShaderInfoLog(v),g.getShaderInfoLog(f));throw Error('Shader unavailable')}
      camera=new T.OrthographicCamera(-1.16,1.16,1.16,-1.16,.1,10)
      camera.position.z=4
      anim=animator(T,scene,opts.char || 'rosy',renderer.capabilities.isWebGL2)
      canvas.addEventListener('webglcontextlost',destroy)
      canvas.style.cssText='width:100%;height:100%;pointer-events:none'
      canvas.setAttribute('aria-hidden','true')
      host.append(canvas)
      target.addEventListener('pointermove',aim)
      target.addEventListener('pointerdown',aim)
      target.addEventListener('pointerleave',reset)
      motion.addListener(schedule)
      document.addEventListener('visibilitychange',schedule)
      size()
      resize.observe(host)
      view.observe(target)
      schedule()
    }
    start().catch(fail)
    return {canvas,classify,destroy,get action(){return action},
      play(a){if (a==='listen'||a==='idle') reset();action=a},finish(){action=action==='cry'?'sad':'done'},
      setLevel(n){level=clamp(n)},react(x=0,y=-.22){point.x=x;point.y=y;tap=true},
      pause(){paused=true;schedule()},resume(){paused=false;schedule()}}
  }
  root.ZolaiPet={mount}
})(window)
