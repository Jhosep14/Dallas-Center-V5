import * as T from "three";
import type { Track } from "./track";

// Project the temple through the lens, with a second, much smaller
// environment reflection at grazing angles. Text stays upright above it.
const vertex = `
  varying vec3 n;
  varying vec2 screen;
  void main(){
    vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);
    screen=p.xy*.5+.5;
    n=normalMatrix*normal;
    gl_Position=p;
  }`;
const fragment = `
  varying vec3 n;
  varying vec2 screen;
  uniform vec3 tint;
  uniform sampler2D temple;
  uniform float roll;
  void main(){
    vec3 N=normalize(n);
    float z=max(0.,N.z);
    vec2 xy=N.xy;
    float radius=length(xy);
    vec3 view=texture2D(temple,screen+.052*xy*(.6-z)).rgb;
    vec3 reflection=texture2D(temple,vec2(.5)+xy*z).rgb;
    float edge=pow(1.-z,1.7);
    float light=dot(N,normalize(vec3(-.36,.72,.53)));
    float caustic=pow(max(0.,dot(N,normalize(vec3(.25,-.85,.44)))),7.);
    float arc=smoothstep(.75,.86,radius)*(1.-smoothstep(.86,.96,radius));
    float vein=sin(8.*xy.x+6.*sin(3.*N.y+roll)+.5*cos(7.*z+2.*roll));
    vec3 body=tint*(.72+.19*light+.035*vein+.63*caustic);
    body+=tint*view*.42+view*.07;
    body+=vec3(.62,.85,.92)*caustic*.34;
    body=mix(body,tint*.31,smoothstep(.68,.94,radius)*.78);
    body+=arc*((max(0.,-xy.y)*.75+max(0.,xy.y)*.22)*tint+vec3(.075));
    body+=reflection*(.22+.36*edge)*smoothstep(.14,.97,light);
    body+=edge*vec3(.88,.95,1.)*.68;
    vec2 q=mat2(.85,.52,-.52,.85)*(xy-vec2(-.29,.58));
    float spec=length(q*vec2(2.1,5.3));
    body+=vec3(.87,.99,1.)*(.32*exp(-1.3*spec*spec)+.49*(1.-smoothstep(.57,.97,spec)));
    body+=vec3(1.,.99,.92)*.92*(1.-smoothstep(.045,.105,length(xy-vec2(-.515,.505))));
    body+=vec3(.99,.95,.75)*.63*(1.-smoothstep(.012,.061,length(xy-vec2(.48,-.67))));
    gl_FragColor=vec4(body,.95-.16*z);
  }`;

// A swept cross section gives the chain a recessed channel and two
// beveled brass rails following the same arc as the collision targets.
function channel(track: Track, d: number) {
  const positions: number[] = [],
    colors: number[] = [],
    indices: number[] = [];
  const steps = 620;
  const side = [
    [0, -0.3, 0.086, 0.046, 0.028],
    [0.34, -0.27, 0.122, 0.074, 0.045],
    [0.44, -0.15, 0.2, 0.125, 0.063],
    [0.48, -0.06, 0.065, 0.032, 0.018],
    [0.5, 0, 0.46, 0.27, 0.094],
    [0.52, 0.045, 1, 0.77, 0.325],
    [0.538, 0.061, 0.65, 0.39, 0.133],
    [0.55, 0.052, 0.25, 0.129, 0.042],
    [0.566, 0.048, 0.39, 0.231, 0.091],
    [0.59, 0.07, 0.68, 0.39, 0.132],
    [0.602, 0.073, 0.91, 0.69, 0.36],
    [0.633, -0.02, 0.25, 0.16, 0.08],
    [0.64, -0.14, 0.07, 0.05, 0.025],
  ];
  const section = side
    .slice(1)
    .reverse()
    .map(([x, ...data]) => [-x, ...data])
    .concat(side);
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const p = track.at(t);
    const dir = track.curve.getTangentAt(t);
    const nx = -dir.y,
      ny = dir.x;
    for (let j = 0; j < section.length; j++) {
      const [off, z, r, g, b] = section[j];
      const a = Math.abs(off);
      const bevel = (nx * 0.44 + ny * 0.86) * Math.sign(off);
      const light =
        (a > 0.47 ? 0.86 + 0.34 * bevel : 1 + bevel * a) *
        (0.98 + 0.043 * Math.sin(400 * t));
      const groove = a > 0.54 && a < 0.6 && i % 7 === 0 ? 0.44 : 1;
      const mul = light * groove;
      positions.push(
        p.x + nx * off * d,
        track.height - p.y - ny * off * d,
        (z - 0.15) * d,
      );
      colors.push(r * mul, g * mul, b * mul);
      if (i && j) {
        const k = i * section.length + j,
          l = k - section.length;
        indices.push(k - 1, k, l, k - 1, l, l - 1);
      }
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  return new T.Mesh(
    geo,
    new T.ShaderMaterial({
      side: T.DoubleSide,
      vertexColors: true,
      vertexShader: `varying vec3 tint; void main(){tint=color; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 tint; void main(){
      float grain=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);
      gl_FragColor=vec4(tint*(.91+.18*grain),1.);
    }`,
    }),
  );
}

export function glassRenderer(canvas: HTMLCanvasElement) {
  const renderer = new T.WebGLRenderer({
    alpha: true,
    canvas,
    antialias: true,
    powerPreference: "high-performance",
  });
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(0, 1, 1, 0, 0.1, 4000);
  camera.position.z = 2000;
  const env = new T.TextureLoader().load("/assets/word-blast/temple.webp");
  const sphere = new T.SphereGeometry(1, 44, 30);
  const balls: T.Mesh<T.SphereGeometry, T.ShaderMaterial>[] = [];
  let used = 0;
  let rail: ReturnType<typeof channel> | undefined;
  function clearRail() {
    if (!rail) return;
    scene.remove(rail);
    rail.geometry.dispose();
    rail.material.dispose();
  }
  return {
    resize(track: Track, d: number, ratio: number) {
      camera.right = track.width;
      camera.top = track.height;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(ratio);
      renderer.setSize(track.width, track.height, false);
      clearRail();
      rail = channel(track, d);
      scene.add(rail);
    },
    marble(
      x: number,
      y: number,
      r: number,
      hex: string,
      roll: number,
      depth = 1,
    ) {
      if (used === balls.length) {
        const mesh = new T.Mesh(
          sphere,
          new T.ShaderMaterial({
            vertexShader: vertex,
            fragmentShader: fragment,
            transparent: true,
            uniforms: {
              tint: { value: new T.Vector3() },
              temple: { value: env },
              roll: { value: 0 },
            },
          }),
        );
        scene.add(mesh);
        balls.push(mesh);
      }
      const mesh = balls[used++];
      const uniforms = mesh.material.uniforms;
      const value = parseInt(hex.slice(1), 16);
      uniforms.tint.value.set(
        (value >> 16) / 255,
        ((value >> 8) & 255) / 255,
        (value & 255) / 255,
      );
      uniforms.roll.value = roll;
      mesh.scale.setScalar(r);
      mesh.position.set(x, camera.top - y, depth * 220);
      mesh.visible = true;
    },
    paint() {
      for (let i = used; i < balls.length; i++) balls[i].visible = false;
      renderer.render(scene, camera);
      used = 0;
    },
    dispose() {
      clearRail();
      sphere.dispose();
      balls.forEach((ball) => ball.material.dispose());
      env.dispose();
      renderer.dispose();
    },
  };
}
