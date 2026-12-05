import React, { useRef, useEffect } from 'react';

interface LivingDarkSmokeLayerProps {
  opacity?: number;
}

export const LivingDarkSmokeLayer: React.FC<LivingDarkSmokeLayerProps> = ({ opacity = 1.0 }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const gl = canvas.getContext('webgl', { alpha: true, antialias: false, powerPreference: 'low-power' });
    if (!gl) return;

    let animId: number;
    let width = (canvas.width = Math.min(window.innerWidth, 1920));
    let height = (canvas.height = Math.min(window.innerHeight, 1080));

    const onResize = () => {
      if (!canvas) return;
      width = canvas.width = Math.min(window.innerWidth, 1920);
      height = canvas.height = Math.min(window.innerHeight, 1080);
      gl.viewport(0, 0, width, height);
    };
    window.addEventListener('resize', onResize);

    const vsSource = `
      attribute vec2 position;
      varying vec2 vUv;
      void main() {
        vUv = (position + 1.0) * 0.5;
        gl_Position = vec4(position, 0.0, 1.0);
      }
    `;

    // Continuous domain-warped Fractional Brownian Motion (FBM) shader
    // Generates organic, non-repeating swirling dark ink smoke at 60fps
    const fsSource = `
      precision mediump float;
      uniform vec2 u_resolution;
      uniform float u_time;
      varying vec2 vUv;

      // 2D Hash & Noise
      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
                   mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
      }

      // Fractional Brownian Motion (4 octaves)
      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        mat2 rot = mat2(0.8, -0.6, 0.6, 0.8);
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p = rot * p * 2.02;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec2 st = gl_FragCoord.xy / u_resolution.xy;
        st.x *= u_resolution.x / u_resolution.y;

        // Slow cinematic turbulent drift
        float t = u_time * 0.08;

        // Domain warping for organic smoke curls
        vec2 q = vec2(fbm(st + vec2(0.0, t * 0.4)),
                      fbm(st + vec2(5.2, 1.3 - t * 0.2)));

        vec2 r = vec2(fbm(st + 2.0 * q + vec2(1.7, 9.2) + 0.15 * t),
                      fbm(st + 2.0 * q + vec2(8.3, 2.8) - 0.12 * t));

        float f = fbm(st + 2.5 * r + t * 0.1);

        // Palette mapping: Obsidian Black (#08080A) to Deep Charcoal (#16161B) with subtle warm undertones
        vec3 colDarkObsidian = vec3(0.035, 0.035, 0.042);
        vec3 colCharcoal     = vec3(0.085, 0.085, 0.105);
        vec3 colWarmSmoke    = vec3(0.125, 0.115, 0.110);
        vec3 colAmberMist    = vec3(0.165, 0.135, 0.090);

        vec3 color = mix(colDarkObsidian, colCharcoal, clamp(f * f * 2.2, 0.0, 1.0));
        color = mix(color, colWarmSmoke, clamp(length(q) * 0.75, 0.0, 1.0));
        color = mix(color, colAmberMist, clamp(length(r.x) * 0.25, 0.0, 1.0));

        // Vignette at edges
        vec2 uvCenter = vUv - 0.5;
        float vignette = 1.0 - dot(uvCenter, uvCenter) * 0.45;
        color *= clamp(vignette, 0.0, 1.0);

        gl_FragColor = vec4(color, 0.98);
      }
    `;

    const createShader = (type: number, source: string) => {
      const shader = gl.createShader(type);
      if (!shader) return null;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        gl.deleteShader(shader);
        return null;
      }
      return shader;
    };

    const vs = createShader(gl.VERTEX_SHADER, vsSource);
    const fs = createShader(gl.FRAGMENT_SHADER, fsSource);
    if (!vs || !fs) return;

    const program = gl.createProgram();
    if (!program) return;
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      return;
    }
    gl.useProgram(program);

    const posBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );

    const posLoc = gl.getAttribLocation(program, 'position');
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

    const resLoc = gl.getUniformLocation(program, 'u_resolution');
    const timeLoc = gl.getUniformLocation(program, 'u_time');

    gl.viewport(0, 0, width, height);

    const startTime = performance.now();

    const render = (now: number) => {
      const elapsed = (now - startTime) / 1000;
      gl.uniform2f(resLoc, width, height);
      gl.uniform1f(timeLoc, elapsed);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', onResize);
      if (gl) {
        gl.deleteProgram(program);
        gl.deleteShader(vs);
        gl.deleteShader(fs);
        gl.deleteBuffer(posBuffer);
      }
    };
  }, []);

  if (opacity <= 0.01) return null;

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 w-full h-full pointer-events-none select-none transition-opacity duration-1000"
      style={{ opacity }}
    />
  );
};
