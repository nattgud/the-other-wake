// WebGL compositor. Takes three 2D canvases:
//   background — sky, clouds and the far sea, already coloured for the time of day (unlit)
//   foreground — the ship, people and near sea in their own colours (lit here), with alpha
//   mask       — R: open to the sky (1) or indoors (0), G: emissive, B: under the sea surface
// and combines them with up to MAX_LIGHTS point lights, fog, lightning and film treatment.

export const MAX_LIGHTS = 40;

const VERTEX = `#version 300 es
in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

const FRAGMENT = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;

uniform sampler2D uBackground;
uniform sampler2D uForeground;
uniform sampler2D uMask;
uniform vec2 uResolution;
uniform vec3 uSkyAmbient;
uniform vec3 uIndoorAmbient;
uniform float uFlash;
uniform float uFog;
uniform vec3 uFogColour;
uniform float uTime;
uniform float uGrain;
uniform float uVignette;
uniform float uDread;
uniform float uPeer;
uniform mat3 uScreenToShip;
uniform int uLightCount;
uniform vec4 uLightA[${MAX_LIGHTS}]; // screen x, screen y, radius px, intensity
uniform vec4 uLightB[${MAX_LIGHTS}]; // colour rgb, fog glow
uniform vec4 uLightC[${MAX_LIGHTS}]; // clip rect in ship metres: x0, y0, x1, y1

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

vec3 softClip(vec3 c) {
  vec3 over = max(c - 0.8, 0.0);
  return min(c, 0.8) + 0.2 * (1.0 - exp(-over / 0.2));
}

void main() {
  vec2 uv = vUv;
  vec2 screen = vec2(uv.x, 1.0 - uv.y) * uResolution;
  vec3 ship = uScreenToShip * vec3(screen, 1.0);

  vec4 bg = texture(uBackground, uv);
  vec4 fg = texture(uForeground, uv);
  vec4 mask = texture(uMask, uv);
  float outdoor = mask.r;
  float emissive = mask.g;
  float underwater = mask.b;

  vec3 lightSum = vec3(0.0);
  vec3 glow = vec3(0.0);
  for (int i = 0; i < ${MAX_LIGHTS}; i++) {
    if (i >= uLightCount) break;
    vec4 a = uLightA[i];
    vec4 b = uLightB[i];
    vec4 c = uLightC[i];
    float d = distance(screen, a.xy);
    float r = a.z;
    if (d > r * 1.3) continue;
    float falloff = clamp(1.0 - d / r, 0.0, 1.0);
    float att = falloff * falloff * (0.75 + 0.25 * falloff) + 0.45 * exp(-d / (r * 0.06));
    float soft = 0.18;
    float clip = smoothstep(c.x - soft, c.x + soft, ship.x) * (1.0 - smoothstep(c.z - soft, c.z + soft, ship.x)) *
                 smoothstep(c.y - soft, c.y + soft, ship.y) * (1.0 - smoothstep(c.w - soft, c.w + soft, ship.y));
    lightSum += b.rgb * a.w * att * clip;
    // Halo in rain and fog: ignores walls only slightly
    float halo = exp(-d / (r * 0.22)) * b.a;
    glow += b.rgb * a.w * halo * mix(0.25, 1.0, clip);
  }

  vec3 ambient = mix(uIndoorAmbient, uSkyAmbient, outdoor);
  // At a porthole your eyes get used to the dark outside
  ambient += vec3(0.05, 0.09, 0.11) * uPeer * outdoor;
  ambient *= mix(1.0, 0.45 + 0.75 * uPeer, underwater);
  vec3 light = ambient + lightSum * mix(1.0, 0.55, underwater);
  vec3 lit = fg.rgb * light + fg.rgb * emissive * 1.15;

  vec3 sky = bg.rgb * (1.0 + uFlash * 0.9) + vec3(0.55, 0.6, 0.7) * uFlash * 0.12;
  vec3 colour = mix(sky, lit, fg.a);

  // Fog and rain-haze: only outside; lanterns bloom in it
  float outside = 1.0 - (1.0 - outdoor) * fg.a;
  vec3 fogLight = uFogColour * (length(uSkyAmbient) * 0.9 + 0.02);
  colour = mix(colour, fogLight, uFog * outside * 0.55);
  colour += glow * (0.08 + uFog * 0.35) * outside;
  colour += glow * 0.03 * (1.0 - outside);

  // Dread: desaturate and pull in the edges (driven by the story in later rounds)
  float luma = dot(colour, vec3(0.299, 0.587, 0.114));
  colour = mix(colour, vec3(luma), 0.18 + uDread * 0.5);

  colour = softClip(colour);

  vec2 centred = uv - 0.5;
  float vig = 1.0 - dot(centred, centred) * (uVignette + uDread * 1.2);
  colour *= clamp(vig, 0.0, 1.0);

  // Looking out through a porthole: a brass ring and thick, salt-smeared glass
  if (uPeer > 0.001) {
    vec2 d = (screen - uResolution * 0.5) / min(uResolution.x, uResolution.y);
    float r = length(d);
    float edge = smoothstep(0.40, 0.415, r);
    float ring = edge * (1.0 - smoothstep(0.43, 0.47, r));
    vec3 brass = vec3(0.09, 0.065, 0.03) * (0.7 + 0.6 * clamp(-d.y * 2.0 + 0.3, 0.0, 1.0));
    vec3 framed = mix(colour * (1.0 - smoothstep(0.25, 0.41, r) * 0.45), mix(vec3(0.004), brass, ring), edge);
    framed += vec3(0.02, 0.025, 0.03) * smoothstep(0.3, 0.0, distance(d, vec2(-0.16, -0.18))) * (1.0 - edge);
    colour = mix(colour, framed, uPeer);
  }

  float grain = hash12(gl_FragCoord.xy + fract(uTime * 7.13) * 1000.0) - 0.5;
  colour += grain * uGrain;

  outColor = vec4(colour, 1.0);
}`;

export class LightingCompositor {
  constructor(canvas) {
    const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, premultipliedAlpha: false, preserveDrawingBuffer: false });
    if (!gl) throw new Error("WebGL2 unavailable");
    this.gl = gl;
    this.program = link(gl, VERTEX, FRAGMENT);
    gl.useProgram(this.program);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const location = gl.getAttribLocation(this.program, "aPos");
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, 2, gl.FLOAT, false, 0, 0);

    this.textures = ["uBackground", "uForeground", "uMask"].map((name, unit) => {
      const texture = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.uniform1i(gl.getUniformLocation(this.program, name), unit);
      return texture;
    });
    this.uniforms = {};
    for (const name of ["uResolution", "uSkyAmbient", "uIndoorAmbient", "uFlash", "uFog", "uFogColour", "uTime", "uGrain", "uVignette", "uDread", "uPeer", "uScreenToShip", "uLightCount", "uLightA", "uLightB", "uLightC"]) {
      this.uniforms[name] = gl.getUniformLocation(this.program, name);
    }
    this.lightA = new Float32Array(MAX_LIGHTS * 4);
    this.lightB = new Float32Array(MAX_LIGHTS * 4);
    this.lightC = new Float32Array(MAX_LIGHTS * 4);
  }

  render({ background, foreground, mask, width, height, skyAmbient, indoorAmbient, flash, fog, fogColour, time, grain, vignette, dread, peer = 0, screenToShip, lights }) {
    const gl = this.gl;
    gl.viewport(0, 0, width, height);
    gl.useProgram(this.program);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    [background, foreground, mask].forEach((source, unit) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, this.textures[unit]);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    });
    const u = this.uniforms;
    gl.uniform2f(u.uResolution, width, height);
    gl.uniform3fv(u.uSkyAmbient, skyAmbient);
    gl.uniform3fv(u.uIndoorAmbient, indoorAmbient);
    gl.uniform1f(u.uFlash, flash);
    gl.uniform1f(u.uFog, fog);
    gl.uniform3fv(u.uFogColour, fogColour);
    gl.uniform1f(u.uTime, time);
    gl.uniform1f(u.uGrain, grain);
    gl.uniform1f(u.uVignette, vignette);
    gl.uniform1f(u.uDread, dread);
    gl.uniform1f(u.uPeer, peer);
    gl.uniformMatrix3fv(u.uScreenToShip, false, screenToShip);
    const count = Math.min(lights.length, MAX_LIGHTS);
    for (let i = 0; i < count; i += 1) {
      const light = lights[i];
      this.lightA.set([light.sx, light.sy, light.radius, light.intensity], i * 4);
      this.lightB.set([light.colour[0], light.colour[1], light.colour[2], light.halo ?? 0.5], i * 4);
      this.lightC.set(light.clip, i * 4);
    }
    gl.uniform1i(u.uLightCount, count);
    gl.uniform4fv(u.uLightA, this.lightA);
    gl.uniform4fv(u.uLightB, this.lightB);
    gl.uniform4fv(u.uLightC, this.lightC);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
}

function link(gl, vertexSource, fragmentSource) {
  const compile = (type, source) => {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    return shader;
  };
  const program = gl.createProgram();
  gl.attachShader(program, compile(gl.VERTEX_SHADER, vertexSource));
  gl.attachShader(program, compile(gl.FRAGMENT_SHADER, fragmentSource));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  return program;
}
