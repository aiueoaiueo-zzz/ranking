import * as THREE from 'three';
// 古いビデオのような、にじむ光とざらつき。
export class Post {
  constructor(r) {
    this.r = r; this.scale = 1;
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    this.u = { t: { value: this.rt.texture }, time: { value: 0 }, fear: { value: 0 }, dusk: { value: 0 }, res: { value: new THREE.Vector2() } };
    this.m = new THREE.ShaderMaterial({
      uniforms: this.u, depthTest: false, depthWrite: false, toneMapped: false,
      vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: `varying vec2 v;uniform sampler2D t;uniform float time,fear,dusk;uniform vec2 res;
      float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      vec3 bl(vec2 u,float l){vec2 o=exp2(l)*.6/res;return (textureLod(t,u+o,l).rgb+textureLod(t,u-o,l).rgb+textureLod(t,u+vec2(o.x,-o.y),l).rgb+textureLod(t,u+vec2(-o.x,o.y),l).rgb)*.25;}
      void main(){vec2 c=v-.5;float r=dot(c,c);vec2 u=v+c*r*.05;
        u.x+=(h(vec2(floor(v.y*240.),floor(time*18.)))-.5)*.0035*fear;
        float a=.0022+r*.006+fear*.006;
        vec3 k=vec3(texture2D(t,u+vec2(a,0.)).r,texture2D(t,u).g,texture2D(t,u-vec2(a,0.)).b);
        vec3 b=bl(u,3.)*.4+bl(u,4.5)*.35+bl(u,6.)*.25;
        k=mix(k,b,.2)+max(b-.6,0.)*.45;
        float l=dot(k,vec3(.3,.59,.11));
        k=mix(k,vec3(l)*vec3(1.02,.96,1.02),fear*.55);
        k*=mix(vec3(1.02,1.,1.03),vec3(1.08,.93,1.02),dusk);
        k*=1.-r*(.55+fear*1.7);
        k*=1.14;k=k*(1.+k*.16)/(1.+k*.42);
        k=mix(k*12.92,1.055*pow(max(k,0.),vec3(1./2.4))-.055,step(.0031308,k));
        k=k*.95+.03;
        k+=(h(v*res+fract(time)*91.)-.5)*(.038+fear*.045);
        k-=.006*sin(v.y*res.y*1.6);
        gl_FragColor=vec4(k,1.);}`,
    });
    const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); tri.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
    this.mesh = new THREE.Mesh(tri, this.m); this.mesh.frustumCulled = false; this.cam = new THREE.Camera(); this.s = new THREE.Scene(); this.s.add(this.mesh);
  }
  size(w, h) {
    const p = Math.min(devicePixelRatio || 1, 1.5); this.r.setPixelRatio(p); this.r.setSize(w, h);
    const x = Math.max(2, w * p * this.scale | 0), y = Math.max(2, h * p * this.scale | 0); this.rt.setSize(x, y); this.u.res.value.set(x, y);
  }
  render(scene, cam) { this.r.setRenderTarget(this.rt); this.r.render(scene, cam); this.r.setRenderTarget(null); this.r.render(this.s, this.cam); }
}
