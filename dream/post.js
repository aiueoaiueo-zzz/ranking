import * as THREE from 'three';
// 80年代の特撮映画のフィルム: 浅いピント、にじむ光、緑の影と藤色のハイライト。
const VS = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
export class Post {
  constructor(r, low) {
    this.r = r; this.low = low; this.scale = low ? .8 : 1; const H = THREE.HalfFloatType;
    this.a = new THREE.WebGLRenderTarget(4, 4, { type: H, samples: low ? 2 : 4 }); this.a.depthTexture = new THREE.DepthTexture(4, 4); this.a.depthTexture.type = THREE.UnsignedIntType;
    this.b = new THREE.WebGLRenderTarget(4, 4, { type: H, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    const u = this.u = { t: { value: this.a.texture }, dz: { value: this.a.depthTexture }, bl: { value: this.b.texture }, time: { value: 0 }, focus: { value: 7 }, dread: { value: 0 }, sun: { value: 0 }, eye: { value: 0 }, black: { value: 0 }, near: { value: .1 }, far: { value: 220 }, res: { value: new THREE.Vector2() }, asp: { value: 1 }, P: { value: new THREE.Matrix4() }, vl: { value: null }, vol: { value: 0 }, sh: { value: null }, sm: { value: new THREE.Matrix4() }, iv: { value: new THREE.Matrix4() }, cp: { value: new THREE.Vector3() }, cf: { value: new THREE.Vector3() }, sd: { value: new THREE.Vector3() }, sk: { value: new THREE.Color() } };
    this.d = low ? null : new THREE.WebGLRenderTarget(4, 4, { type: H, depthBuffer: false }); if (this.d) u.vl.value = this.d.texture;
    const common = `varying vec2 v;uniform sampler2D t,dz,bl;uniform float time,focus,dread,sun,eye,black,near,far,asp;uniform vec2 res;
      float Z(vec2 u){float d=texture2D(dz,u).x*2.-1.;return 2.*near*far/(far+near-d*(far-near));}
      float C(float z){return clamp(abs(1./focus-1./z)*focus*(z<focus?.62:.42)-.06,0.,1.)*(z<focus?mix(.6,0.,smoothstep(1.3,3.,focus)):mix(.8,.16,smoothstep(2.,6.,focus)))*mix(1.,smoothstep(.75,1.,z),step(1.1,focus));} /* 探索中は手前をぼかさない。手に持った物はいつもくっきり */
      float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}`;
    const M = (f) => new THREE.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, vertexShader: VS, fragmentShader: common + f });
    // 光の筋: 目からの線にそって、木の影と木もれ日のまだらを調べ、光っている空気を足し合わせる
    if (!low) this.m0 = M(`uniform sampler2D sh;uniform mat4 sm,iv;uniform vec3 cp,cf,sd,sk;
      float dh(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float dn(vec2 p,float n){vec2 i=mod(floor(p),n),j=mod(i+1.,n),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(dh(i),dh(vec2(j.x,i.y)),f.x),mix(dh(vec2(i.x,j.y)),dh(j),f.x),f.y);}
      float up(vec4 c){return dot(c,vec4(1.,1./256.,1./65536.,1./16777216.)*255./256.);}
      void main(){vec4 q=iv*vec4(v*2.-1.,1.,1.);vec3 r=normalize(q.xyz/q.w-cp);float L=min(Z(v)/max(.2,dot(r,cf)),34.),a=fract(52.98292*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715)))),S=0.;const int N=30;
        for(int i=0;i<N;i++){float e=(float(i)+a)/float(N),s=e*e*L,ds=2.*e*L/float(N);vec3 w=cp+r*s;vec2 p=w.xz+w.y*vec2(.4545,.6364);float g=smoothstep(.44,.66,dn(p*.6166667,74.)*.68+dn(p*1.9+7.,228.)*.32);if(g<.01)continue;vec4 c=sm*vec4(w,1.);if(all(lessThan(abs(c.xyz-.5),vec3(.49))))g*=step(c.z-.002,up(texture2D(sh,c.xy)));
          S+=g*ds*exp(-s*.045)*(.65+.5*dn(w.xz*.5+vec2(time*.12,w.y*.6),4096.))*smoothstep(13.,5.,w.y-cp.y+1.6);}
        gl_FragColor=vec4(sk*S*(.40+1.9*pow(max(0.,dot(r,sd)),5.)),1.);}`);
    this.m1 = M(`void main(){float z=Z(v),c=C(z);vec3 s=min(texture2D(t,v).rgb,6.);float w=1.,mc=c,fw=0.,fc=0.;vec3 F=vec3(0.);float a=fract(52.98292*fract(dot(floor(v*res*.5),vec2(.06711056,.00583715))))*6.283;const int N=${low ? 16 : 32};
      for(int i=0;i<N;i++){float r=sqrt((float(i)+.5)/float(N)),g=a+float(i)*2.39996;vec2 o=vec2(cos(g),sin(g)*asp)*r*.024;float zz=Z(v+o),cc=C(zz);float k=zz<z-.15?cc:z<focus&&zz>z*1.15?c:min(cc,c+.02);vec3 q=min(texture2D(t,v+o).rgb,6.);
        if(zz<z-.15){k=smoothstep(r-.12,r+.06,k)*step(.03,k);F+=q*k;fw+=k;fc=max(fc,k*cc);}else{k=smoothstep(r-.25,r+.05,k);s+=q*k;w+=k;mc=max(mc,k*cc*step(zz,z));}}
      s/=w;if(fw>.01){s=mix(s,F/fw,clamp(fw/max(1.,float(N)*fc*fc),0.,1.));mc=max(mc,fc);}gl_FragColor=vec4(s,mc);} /* 手前のぼけは、覆っている割合で半透明に重ねる */`);
    this.m2 = M(`uniform sampler2D vl;uniform float vol;vec3 L(vec2 u){vec4 b=textureLod(bl,u,0.);b=mix(b,textureLod(bl,u,1.),smoothstep(.1,.3,b.a));return mix(texture2D(t,u).rgb,b.rgb,smoothstep(.04,.22,b.a));}
      void main(){vec2 g=vec2(sin(time*7.1)+sin(time*3.3),sin(time*5.7)*.8)*.00035,u=v+g,q=v-.5;float r=dot(q,q);u-=q*r*.018;
        float z=Z(u),ao=0.;float sr=clamp(.55/z,.004,.09);float a=h(v*res)*6.283;for(int i=0;i<${low ? 8 : 12};i++){float f=(float(i)+.5)/${low ? 8 : 12}.;float n=a+float(i)*2.39996;vec2 o=vec2(cos(n),sin(n)*asp)*sr*sqrt(f);float d=z-Z(u+o);ao+=smoothstep(.02,.22,d)*smoothstep(1.6,.4,d);}ao/=${low ? 8 : 12}.;ao*=(1.-smoothstep(12.,26.,z))*(1.-smoothstep(.10,.30,textureLod(bl,u,2.5).a));
        float ca=.0009+r*.0022+dread*.0025;vec3 k=vec3(L(u+q*ca*2.).r,L(u).g,L(u-q*ca*2.).b);k*=1.-ao*.95;if(vol>0.){vec3 w=vec3(0.);float zz=0.;for(int i=0;i<9;i++){vec2 o=vec2(float(i%3)-1.,float(i/3)-1.)*vec2(2.6)/res;w+=texture2D(vl,u+o).rgb;}k+=w/9.*vol;}
        vec2 o3=vec2(3.,3.*asp)/res.x*4.;vec3 b=(textureLod(bl,u+o3,3.).rgb+textureLod(bl,u-o3,3.).rgb)*.28+(textureLod(bl,u+o3.yx*4.,5.).rgb+textureLod(bl,u-o3.yx*4.,5.).rgb)*.22;
        k=mix(k,b,.13);k+=max(b-.35,0.)*vec3(.62,.42,.5)*.5;
        k*=1.2-dread*.18;k=k*(1.+sun*1.1)+vec3(1.,.70,.30)*sun*sun*(.10+r*1.5);k=mix(k,vec3(5.,4.6,3.6),smoothstep(1.,2.,sun));k=k*(2.51*k+.03)/(k*(2.43*k+.59)+.14);float l=dot(k,vec3(.3,.59,.11));
        k=mix(vec3(l),k,.97-dread*.25);k=mix(k*vec3(.96,1.015,.96),k*vec3(1.045,.965,1.05),smoothstep(.12,.7,l));k=k*.96+vec3(.004,.006,.006);
        k*=1.-r*(.85+dread*1.1);k=mix(k*12.92,1.055*pow(max(k,0.),vec3(1./2.4))-.055,step(.0031308,k));
        float gn=h(floor(v*res*.62)/res+fract(time*13.7))+h(v*res/res+fract(time*7.3))-1.;k+=gn*.007*(1.-l*.55);k*=1.+.012*sin(time*23.);k*=1.-eye*.97*smoothstep(.07,.40,r+.05*q.x*q.x);/* 見られている: 四隅から黒く */gl_FragColor=vec4(k*(1.-black),1.);}`);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2)); this.q = new THREE.Mesh(g, this.m1); this.q.frustumCulled = false; this.s = new THREE.Scene(); this.s.add(this.q); this.c = new THREE.Camera();
  }
  size(w, h) { const p = Math.min(devicePixelRatio || 1, 1.5); this.r.setPixelRatio(p); this.r.setSize(w, h); const x = Math.max(2, w * p * this.scale | 0), y = Math.max(2, h * p * this.scale | 0); this.a.setSize(x, y); this.b.setSize(Math.max(2, x >> 1), Math.max(2, y >> 1)); this.d?.setSize(Math.max(2, x >> 1), Math.max(2, y >> 1)); this.u.res.value.set(x, y); this.u.asp.value = w / h; }
  render(s, c) { const r = this.r, u = this.u; this.u.near.value = c.near; this.u.far.value = c.far; r.setRenderTarget(this.a); r.render(s, c); const l = this.rays, sm = l?.shadow.map?.texture; u.vol.value = this.m0 && sm ? 1 : 0; if (u.vol.value) { u.sh.value = sm; u.sm.value.copy(l.shadow.matrix); c.updateMatrixWorld(); u.iv.value.copy(c.projectionMatrix).multiply(c.matrixWorldInverse).invert(); c.getWorldPosition(u.cp.value); c.getWorldDirection(u.cf.value); u.sd.value.copy(l.position).sub(l.target.position).normalize(); u.sk.value.copy(l.color).multiplyScalar(l.intensity * .0105); this.q.material = this.m0; r.setRenderTarget(this.d); r.render(this.s, this.c); } this.q.material = this.m1; r.setRenderTarget(this.b); r.render(this.s, this.c); this.q.material = this.m2; r.setRenderTarget(null); r.render(this.s, this.c); }
}
