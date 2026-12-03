
'use strict';

window.createPortfolioScene = (badgeCanvas, orbitCanvas, portrait) => {
  const vertex = [
    'attribute vec3 position;',
    'attribute vec2 uv;',
    'attribute float material;',
    'uniform vec2 angles;',
    'uniform vec3 hinge;',
    'uniform vec2 scale;',
    'uniform vec2 offset;',
    'uniform float size;',
    'varying vec2 texcoord;',
    'varying float surface;',
    'void main() {',
    '  float cx = cos(angles.x), sx = sin(angles.x);',
    '  float cy = cos(angles.y), sy = sin(angles.y);',
    '  vec3 local = position - hinge;',
    '  vec3 p = vec3(local.x, cx*local.y-sx*local.z, sx*local.y+cx*local.z);',
    '  p = vec3(cy*p.x+sy*p.z,p.y,cy*p.z-sy*p.x) + hinge;',
    '  float depth = 1.0 - p.z * 0.22;',
    '  gl_Position = vec4(p.xy * scale + offset * depth, -p.z * 0.5, depth);',
    '  gl_PointSize = size / depth;',
    '  texcoord = uv; surface = material;',
    '}'
  ].join('\n');
  const fragment = [
    'precision mediump float;',
    'uniform sampler2D atlas;',
    'uniform vec4 color;',
    'uniform float mode;',
    'varying vec2 texcoord;',
    'varying float surface;',
    'void main() {',
    '  if (mode == 1.0) {',
    '    float r = length(gl_PointCoord - vec2(0.5));',
    '    gl_FragColor = vec4(color.rgb,color.a*(1.0-smoothstep(0.10,0.5,r)));',
    '  } else if (mode == 2.0) {',
    '    vec4 texel = surface > 0.5 ? texture2D(atlas,texcoord) : color;',
    '    if (texel.a < 0.4) discard;',
    '    gl_FragColor = texel;',
    '  } else { gl_FragColor = color; }',
    '}'
  ].join('\n');

  function programFor(canvas, vertices) {
    const gl = canvas.getContext('webgl', { alpha: true, antialias: true });
    if (!gl) return null;
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        gl.deleteShader(shader);
        gl.deleteProgram(program);
        return null;
      }
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
    gl.useProgram(program);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertices), gl.STATIC_DRAW);
    for (const [name, size, offset] of [['position',3,0],['uv',2,12],['material',1,20]]) {
      const attribute = gl.getAttribLocation(program, name);
      gl.enableVertexAttribArray(attribute);
      gl.vertexAttribPointer(attribute, size, gl.FLOAT, false, 24, offset);
    }
    const uniforms = {};
    for (const name of ['angles','hinge','scale','offset','color','mode','size']) uniforms[name] = gl.getUniformLocation(program, name);
    let width = 0;
    let height = 0;
    function resize() {
      const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
      const nextWidth = Math.round(canvas.clientWidth * ratio);
      const nextHeight = Math.round(canvas.clientHeight * ratio);
      if (!nextWidth || !nextHeight) return false;
      if (width !== nextWidth || height !== nextHeight) {
        width = canvas.width = nextWidth;
        height = canvas.height = nextHeight;
        gl.viewport(0, 0, width, height);
      }
      return true;
    }
    return { gl, uniforms, resize, aspect: () => width / height };
  }

  function badgeMesh() {
    const p = [
      [-.68,-.88,.018],[.68,-.88,.018],[.68,.88,.018],[-.68,.88,.018],
      [-.68,-.88,-.018],[.68,-.88,-.018],[.68,.88,-.018],[-.68,.88,-.018]
    ];
    const faces = [[0,1,2,3],[5,4,7,6],[4,0,3,7],[1,5,6,2],[3,2,6,7],[4,5,1,0]];
    const vertices = [];
    faces.forEach((face, index) => {
      const left = index === 1 ? .501 : .001;
      const right = index === 1 ? .999 : .499;
      const uv = [[left,1],[right,1],[right,0],[left,0]];
      for (const corner of [0,1,2,0,2,3]) vertices.push(...p[face[corner]], ...uv[corner], index < 2 ? 1 : 0);
    });
    return vertices;
  }
  function textureFromPortrait() {
    const art = document.createElement('canvas');
    art.width = 1024;
    art.height = 660;
    const ink = art.getContext('2d');
    if (!ink) return null;
    for (const left of [0, 512]) {
      ink.save();
      ink.beginPath();
      ink.roundRect(left, 0, 512, 660, 35);
      ink.clip();
      if (left === 0) {
        const scale = Math.max(512 / portrait.naturalWidth, 660 / portrait.naturalHeight);
        const width = portrait.naturalWidth * scale;
        const height = portrait.naturalHeight * scale;
        const shell = ink.createLinearGradient(0, 0, 512, 660);
        shell.addColorStop(0, '#151517');
        shell.addColorStop(1, '#353538');
        ink.fillStyle = shell;
        ink.fillRect(0, 0, 512, 660);
        ink.save();
        ink.beginPath();
        ink.roundRect(15, 15, 482, 630, 27);
        ink.clip();
        ink.drawImage(portrait, (512 - width) / 2, (660 - height) / 2, width, height);
        const shade = ink.createLinearGradient(0, 0, 0, 660);
        shade.addColorStop(0, '#080a1538');
        shade.addColorStop(.56, '#08080b00');
        shade.addColorStop(1, '#08080bdd');
        ink.fillStyle = shade;
        ink.fillRect(0, 0, 512, 660);
        ink.fillStyle = '#fff';
        ink.font = '850 35px system-ui';
        ink.fillText('ALEXANDRA LIMA', 42, 588);
        ink.fillStyle = '#e9e8ed';
        ink.font = '650 19px system-ui';
        ink.fillText('INFORMÁTICA / UPCH', 43, 621);
        ink.restore();
      } else {
        const back = ink.createLinearGradient(512, 0, 1024, 660);
        back.addColorStop(0, '#24253a');
        back.addColorStop(1, '#10111b');
        ink.fillStyle = back;
        ink.fillRect(left, 0, 512, 660);
        ink.fillStyle = '#efedff';
        ink.font = '700 142px system-ui';
        ink.fillText('AL.', 671, 364);
        ink.fillStyle = '#c9c3df';
        ink.font = '22px monospace';
        ink.fillText('DATA / TECH / DESIGN', 632, 432);
      }
      ink.fillStyle = '#15151d';
      ink.beginPath();
      ink.roundRect(left + 209, 22, 94, 13, 6);
      ink.fill();
      ink.restore();
    }
    return art;
  }
  const badge = programFor(badgeCanvas, badgeMesh());
  let ready = false;
  if (badge) {
    const { gl } = badge;
    gl.enable(gl.DEPTH_TEST);
    badgeCanvas.addEventListener('webglcontextlost', () => { ready = false; });
    function upload() {
      if (!portrait.naturalWidth || gl.isContextLost()) return;
      const art = textureFromPortrait();
      if (!art) return;
      const texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      try {
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,art);
      } catch {
        gl.deleteTexture(texture);
        return;
      }
      ready = true;
      badgeCanvas.dispatchEvent(new Event('meshready'));
    }
    if (portrait.complete) upload();
    else portrait.addEventListener('load', upload, { once: true });
  }
  const orbitalVertices = [];
  const orbitPoints = 96;
  for (let ring = 0; ring < 3; ring++) {
    const tilt = [0.36,-.61,1.09][ring];
    for(let i = 0; i < orbitPoints; i++) {
      const a = Math.PI * 2 * i / orbitPoints;
      const x = Math.cos(a) * (1+ring*.08);
      const y = Math.sin(a) * (.43+ring*.06);
      orbitalVertices.push(x*Math.cos(tilt)-y*Math.sin(tilt),x*Math.sin(tilt)+y*Math.cos(tilt),Math.sin(a)*.31,0,0,0);
    }
  }
  for (let i = 0; i < 76; i++) {
    orbitalVertices.push(Math.sin(i*32.17)*1.29,Math.cos(i*19.37)*.97,Math.sin(i*12.91)*.81,0,0,0);
  }
  const orbit = programFor(orbitCanvas, orbitalVertices);
  const orbitColors = [[.64,.99,.38,.46],[.74,.55,1,.48],[.34,.85,1,.45]];
  return {
    drawBadge(pitch, yaw) {
      if (!ready || !badge.resize()) return false;
      const { gl, uniforms: u } = badge;
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform2f(u.angles, pitch*Math.PI/180, yaw*Math.PI/180);
      // Project the slot to 5% of the card height, where the clasp ends.
      gl.uniform3f(u.hinge, 0, .8, 0);
      gl.uniform2f(u.scale, .75/badge.aspect(), .75);
      gl.uniform2f(u.offset,0,0);
      gl.uniform4f(u.color,.10,.10,.11,1);
      gl.uniform1f(u.mode,2);
      gl.drawArrays(gl.TRIANGLES,0,36);
      return true;
    },
    drawOrbit(time,x,y) {
      if (!orbit || orbit.gl.isContextLost() || !orbit.resize()) return;
      const { gl, uniforms: u } = orbit;
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(u.angles,.11+y*.44,Math.sin(time/3900)*.38+x*.72);
      gl.uniform2f(u.scale,.68/Math.max(1,orbit.aspect()),.82);
      gl.uniform2f(u.offset,x*.15,-y*.12);
      gl.uniform1f(u.mode,0);
      orbitColors.forEach((color,i) => {
        gl.uniform4fv(u.color,color);
        gl.drawArrays(gl.LINE_LOOP,i*orbitPoints,orbitPoints);
      });
      gl.uniform1f(u.mode,1);
      gl.uniform1f(u.size,3.5);
      gl.uniform4f(u.color,.74,.88,1,.76);
      gl.drawArrays(gl.POINTS,3*orbitPoints,76);
    }
  };
};
