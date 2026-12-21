import * as T from "three";

const vertexShader = `
  varying vec2 tex;
  varying vec3 n;
  void main() {
    tex=uv;
    n=normalMatrix*normal;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`;

const stoneShader = `
  uniform sampler2D basalt;
  varying vec2 tex;
  varying vec3 n;
  void main() {
    vec3 surface=texture2D(basalt,tex).rgb;
    vec3 normal=normalize(n);
    float lava=smoothstep(.13,.4,surface.r-surface.b);
    float rim=pow(1.-max(normal.z,0.),2.2);
    float light=.38+.82*max(dot(normal,normalize(vec3(-.62,-.6,.64))),0.);
    vec3 color=surface*light*vec3(.88,.93,1.1);
    color=mix(color,surface*1.75+vec3(.17,.025,.0),lava);
    color+=vec3(1.,.32,.03)*(rim*1.8+max(normal.y,0.)*.27);
    gl_FragColor=vec4(color,1.);
  }`;

// Evolving flame tongues are evaluated in the direction of the wake.
// The glow extends past the irregular silhouette of the rotating rock.
const fireShader = `
  uniform float time;
  varying vec2 tex;
  float hash(vec2 p) {
    vec3 q = fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
    q += dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
  }
  float noise(vec2 p) {
    vec2 i=floor(p), f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
               mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
  }
  float fbm(vec2 p) {
    return noise(p)*.52+noise(p*2.13)*.27+noise(p*4.61)*.14+noise(p*9.2)*.07;
  }
  void main() {
    vec2 p=(tex-vec2(.5,.3))*vec2(6.,10.);
    float y=max(0.,p.y);
    vec2 f=vec2(p.x*3.,p.y*1.28-time*4.);
    float billow=fbm(f+vec2(0.,fbm(f*.5+time)*2.));
    float flow=fbm(vec2(p.x*6.,p.y*.66-time*2.3)+billow*.75);
    float d=length(vec2(p.x,p.y-y));
    float width=1.-smoothstep(0.,6.8,y);
    float fuel=1.-d*.82-y*.18+(billow-.52)*.98+(flow-.5)*.72;
    float flame=smoothstep(-.18,.38,fuel)*width;
    float halo=exp(-d*d*.48)*exp(-.52*y);
    vec3 color=vec3(1.,.18,.012)*flame+vec3(.95,.63,.08)*smoothstep(.19,.75,fuel)*width;
    color+=vec3(.83,.18,.04)*halo;
    color+=vec3(.67,.44,.12)*exp(-2.*abs(length(p)-.94));
    color*=1.-smoothstep(1.5,3.,d);
    color*=1.-smoothstep(4.,6.9,y);
    gl_FragColor=vec4(color,clamp(color.r,0.,1.));
  }`;

export function createMeteor(index: number, texture: T.Texture) {
  const shape = new T.IcosahedronGeometry(1, 9);
  const position = shape.getAttribute("position");
  const point = new T.Vector3();
  for (let i = 0; i < position.count; i++) {
    point.fromBufferAttribute(position, i);
    const { x, y, z } = point;
    const radius =
      1 +
      0.09 * Math.sin(4 * y + index + 3 * z) * Math.cos(6 * x - y) +
      0.055 * Math.cos(x * 13 - z * 7) * Math.sin(y * 12 + x * 5) +
      0.03 * Math.sin(x * 27 + y * 31 + z * 8);
    position.setXYZ(i, x * radius, y * radius * 0.94, z * radius * 1.08);
  }
  shape.computeVertexNormals();
  const rock = new T.Mesh(
    shape,
    new T.ShaderMaterial({
      uniforms: { basalt: { value: texture } },
      vertexShader,
      fragmentShader: stoneShader,
    }),
  );
  const fire = new T.Mesh(
    new T.PlaneGeometry(6, 10).translate(0, 2, -1.2),
    new T.ShaderMaterial({
      uniforms: { time: { value: 0 } },
      vertexShader,
      fragmentShader: fireShader,
      transparent: true,
      depthWrite: false,
      premultipliedAlpha: true,
      blending: T.AdditiveBlending,
    }),
  );
  const root = new T.Group();
  root.add(rock, fire);
  return {
    root,
    animate(time: number, angle: number) {
      fire.rotation.z = -angle;
      fire.material.uniforms.time.value = time + index * 4;
      rock.rotation.set(
        time * 0.41 + index * 2.2,
        time * 0.7 + index,
        time * 0.13,
      );
    },
  };
}
