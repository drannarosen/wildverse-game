import{$ as e,A as t,B as n,C as r,D as i,E as a,F as o,G as s,H as c,I as l,K as u,L as d,M as f,N as p,O as m,P as h,Q as g,R as _,S as v,T as y,U as b,V as x,W as S,X as C,Y as w,Z as T,_ as E,a as ee,at as D,b as te,c as ne,ct as O,d as re,et as k,f as ie,g as A,h as ae,i as oe,it as j,j as M,k as se,l as ce,m as le,n as N,nt as ue,o as de,ot as P,p as et,q as tt,r as nt,rt as F,s as rt,st as it,t as at,tt as ot,u as st,v as ct,w as I,x as lt,y as ut,z as L}from"./index-lW7ByXj-.js";var R={name:`CopyShader`,uniforms:{tDiffuse:{value:null},opacity:{value:1}},vertexShader:`

		varying vec2 vUv;

		void main() {

			vUv = uv;
			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

		}`,fragmentShader:`

		uniform float opacity;

		uniform sampler2D tDiffuse;

		varying vec2 vUv;

		void main() {

			vec4 texel = texture2D( tDiffuse, vUv );
			gl_FragColor = opacity * texel;


		}`},z=class{constructor(){this.isPass=!0,this.enabled=!0,this.needsSwap=!0,this.clear=!1,this.renderToScreen=!1}setSize(){}render(){console.error(`THREE.Pass: .render() must be implemented in derived pass.`)}dispose(){}},dt=new x(-1,1,1,-1,0,1),en=new class extends v{constructor(){super(),this.setAttribute(`position`,new se([-1,3,0,-1,-1,0,3,-1,0],3)),this.setAttribute(`uv`,new se([0,2,0,0,2,0],2))}},B=class{constructor(e){this._mesh=new d(en,e)}dispose(){this._mesh.geometry.dispose()}render(e){e.render(this._mesh,dt)}get material(){return this._mesh.material}set material(e){this._mesh.material=e}},tn=class extends z{constructor(e,t=`tDiffuse`){super(),this.textureID=t,this.uniforms=null,this.material=null,e instanceof C?(this.uniforms=e.uniforms,this.material=e):e&&(this.uniforms=F.clone(e.uniforms),this.material=new C({name:e.name===void 0?`unspecified`:e.name,defines:Object.assign({},e.defines),uniforms:this.uniforms,vertexShader:e.vertexShader,fragmentShader:e.fragmentShader})),this._fsQuad=new B(this.material)}render(e,t,n){this.uniforms[this.textureID]&&(this.uniforms[this.textureID].value=n.texture),this._fsQuad.material=this.material,this.renderToScreen?(e.setRenderTarget(null),this._fsQuad.render(e)):(e.setRenderTarget(t),this.clear&&e.clear(e.autoClearColor,e.autoClearDepth,e.autoClearStencil),this._fsQuad.render(e))}dispose(){this.material.dispose(),this._fsQuad.dispose()}},nn=class extends z{constructor(e,t){super(),this.scene=e,this.camera=t,this.clear=!0,this.needsSwap=!1,this.inverse=!1}render(e,t,n){let r=e.getContext(),i=e.state,a,o;i.buffers.color.setMask(!1),i.buffers.depth.setMask(!1),i.buffers.color.setLocked(!0),i.buffers.depth.setLocked(!0),this.inverse?(a=0,o=1):(a=1,o=0),i.buffers.stencil.setTest(!0),i.buffers.stencil.setOp(r.REPLACE,r.REPLACE,r.REPLACE),i.buffers.stencil.setFunc(r.ALWAYS,a,0xffffffff),i.buffers.stencil.setClear(o),i.buffers.stencil.setLocked(!0),e.setRenderTarget(n),this.clear&&e.clear(),e.render(this.scene,this.camera),e.setRenderTarget(t),this.clear&&e.clear(),e.render(this.scene,this.camera),i.buffers.color.setLocked(!1),i.buffers.depth.setLocked(!1),i.buffers.color.setMask(!0),i.buffers.depth.setMask(!0),i.buffers.stencil.setLocked(!1),i.buffers.stencil.setFunc(r.EQUAL,1,0xffffffff),i.buffers.stencil.setOp(r.KEEP,r.KEEP,r.KEEP),i.buffers.stencil.setLocked(!0)}},rn=class extends z{constructor(){super(),this.needsSwap=!1}render(e){e.state.buffers.stencil.setLocked(!1),e.state.buffers.stencil.setTest(!1)}},an=class{constructor(t,n){if(this.renderer=t,this._pixelRatio=t.getPixelRatio(),n===void 0){let e=t.getSize(new j);this._width=e.width,this._height=e.height,n=new P(this._width*this._pixelRatio,this._height*this._pixelRatio,{type:M}),n.texture.name=`EffectComposer.rt1`}else this._width=n.width,this._height=n.height;this.renderTarget1=n,this.renderTarget2=n.clone(),this.renderTarget2.texture.name=`EffectComposer.rt2`,this.writeBuffer=this.renderTarget1,this.readBuffer=this.renderTarget2,this.renderToScreen=!0,this.passes=[],this.copyPass=new tn(R),this.copyPass.material.blending=0,this.timer=new e}swapBuffers(){let e=this.readBuffer;this.readBuffer=this.writeBuffer,this.writeBuffer=e}addPass(e){this.passes.push(e),e.setSize(this._width*this._pixelRatio,this._height*this._pixelRatio)}insertPass(e,t){this.passes.splice(t,0,e),e.setSize(this._width*this._pixelRatio,this._height*this._pixelRatio)}removePass(e){let t=this.passes.indexOf(e);t!==-1&&this.passes.splice(t,1)}isLastEnabledPass(e){for(let t=e+1;t<this.passes.length;t++)if(this.passes[t].enabled)return!1;return!0}render(e){this.timer.update(),e===void 0&&(e=this.timer.getDelta());let t=this.renderer.getRenderTarget(),n=!1;for(let t=0,r=this.passes.length;t<r;t++){let r=this.passes[t];if(r.enabled!==!1){if(r.renderToScreen=this.renderToScreen&&this.isLastEnabledPass(t),r.render(this.renderer,this.writeBuffer,this.readBuffer,e,n),r.needsSwap){if(n){let t=this.renderer.getContext(),n=this.renderer.state.buffers.stencil;n.setFunc(t.NOTEQUAL,1,0xffffffff),this.copyPass.render(this.renderer,this.writeBuffer,this.readBuffer,e),n.setFunc(t.EQUAL,1,0xffffffff)}this.swapBuffers()}nn!==void 0&&(r instanceof nn?n=!0:r instanceof rn&&(n=!1))}}this.renderer.setRenderTarget(t)}reset(e){if(e===void 0){let t=this.renderer.getSize(new j);this._pixelRatio=this.renderer.getPixelRatio(),this._width=t.width,this._height=t.height,(e=this.renderTarget1.clone()).setSize(this._width*this._pixelRatio,this._height*this._pixelRatio)}this.renderTarget1.dispose(),this.renderTarget2.dispose(),this.renderTarget1=e,this.renderTarget2=e.clone(),this.writeBuffer=this.renderTarget1,this.readBuffer=this.renderTarget2}setSize(e,t){this._width=e,this._height=t;let n=this._width*this._pixelRatio,r=this._height*this._pixelRatio;this.renderTarget1.setSize(n,r),this.renderTarget2.setSize(n,r);for(let e=0;e<this.passes.length;e++)this.passes[e].setSize(n,r)}setPixelRatio(e){this._pixelRatio=e,this.setSize(this._width,this._height)}dispose(){this.renderTarget1.dispose(),this.renderTarget2.dispose(),this.copyPass.dispose()}},V={name:`OutputShader`,uniforms:{tDiffuse:{value:null},toneMappingExposure:{value:1}},vertexShader:`
		precision highp float;

		uniform mat4 modelViewMatrix;
		uniform mat4 projectionMatrix;

		attribute vec3 position;
		attribute vec2 uv;

		varying vec2 vUv;

		void main() {

			vUv = uv;
			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

		}`,fragmentShader:`

		precision highp float;

		uniform sampler2D tDiffuse;

		#include <tonemapping_pars_fragment>
		#include <colorspace_pars_fragment>

		varying vec2 vUv;

		void main() {

			gl_FragColor = texture2D( tDiffuse, vUv );

			// tone mapping

			#ifdef LINEAR_TONE_MAPPING

				gl_FragColor.rgb = LinearToneMapping( gl_FragColor.rgb );

			#elif defined( REINHARD_TONE_MAPPING )

				gl_FragColor.rgb = ReinhardToneMapping( gl_FragColor.rgb );

			#elif defined( CINEON_TONE_MAPPING )

				gl_FragColor.rgb = CineonToneMapping( gl_FragColor.rgb );

			#elif defined( ACES_FILMIC_TONE_MAPPING )

				gl_FragColor.rgb = ACESFilmicToneMapping( gl_FragColor.rgb );

			#elif defined( AGX_TONE_MAPPING )

				gl_FragColor.rgb = AgXToneMapping( gl_FragColor.rgb );

			#elif defined( NEUTRAL_TONE_MAPPING )

				gl_FragColor.rgb = NeutralToneMapping( gl_FragColor.rgb );

			#elif defined( CUSTOM_TONE_MAPPING )

				gl_FragColor.rgb = CustomToneMapping( gl_FragColor.rgb );

			#endif

			// color space

			#ifdef SRGB_TRANSFER

				gl_FragColor = sRGBTransferOETF( gl_FragColor );

			#endif

		}`},on=class extends z{constructor(){super(),this.isOutputPass=!0,this.uniforms=F.clone(V.uniforms),this.material=new tt({name:V.name,uniforms:this.uniforms,vertexShader:V.vertexShader,fragmentShader:V.fragmentShader}),this._fsQuad=new B(this.material),this._outputColorSpace=null,this._toneMapping=null}render(e,t,n){this.uniforms.tDiffuse.value=n.texture,this.uniforms.toneMappingExposure.value=e.toneMappingExposure,(this._outputColorSpace!==e.outputColorSpace||this._toneMapping!==e.toneMapping)&&(this._outputColorSpace=e.outputColorSpace,this._toneMapping=e.toneMapping,this.material.defines={},y.getTransfer(this._outputColorSpace)===`srgb`&&(this.material.defines.SRGB_TRANSFER=``),this._toneMapping===1?this.material.defines.LINEAR_TONE_MAPPING=``:this._toneMapping===2?this.material.defines.REINHARD_TONE_MAPPING=``:this._toneMapping===3?this.material.defines.CINEON_TONE_MAPPING=``:this._toneMapping===4?this.material.defines.ACES_FILMIC_TONE_MAPPING=``:this._toneMapping===6?this.material.defines.AGX_TONE_MAPPING=``:this._toneMapping===7?this.material.defines.NEUTRAL_TONE_MAPPING=``:this._toneMapping===5&&(this.material.defines.CUSTOM_TONE_MAPPING=``),this.material.needsUpdate=!0),this.renderToScreen===!0?(e.setRenderTarget(null),this._fsQuad.render(e)):(e.setRenderTarget(t),this.clear&&e.clear(e.autoClearColor,e.autoClearDepth,e.autoClearStencil),this._fsQuad.render(e))}dispose(){this.material.dispose(),this._fsQuad.dispose()}},sn=class extends z{constructor(e,t,n=null,r=null,i=null){super(),this.scene=e,this.camera=t,this.overrideMaterial=n,this.clearColor=r,this.clearAlpha=i,this.clear=!0,this.clearDepth=!1,this.needsSwap=!1,this.isRenderPass=!0,this._oldClearColor=new I}render(e,t,n){let r=e.autoClear,i,a;e.autoClear=!1,this.overrideMaterial!==null&&(a=this.scene.overrideMaterial,this.scene.overrideMaterial=this.overrideMaterial),this.clearColor!==null&&(e.getClearColor(this._oldClearColor),e.setClearColor(this.clearColor,e.getClearAlpha())),this.clearAlpha!==null&&(i=e.getClearAlpha(),e.setClearAlpha(this.clearAlpha)),this.clearDepth==1&&e.clearDepth(),e.setRenderTarget(this.renderToScreen?null:n),this.clear===!0&&e.clear(e.autoClearColor,e.autoClearDepth,e.autoClearStencil),e.render(this.scene,this.camera),this.clearColor!==null&&e.setClearColor(this._oldClearColor),this.clearAlpha!==null&&e.setClearAlpha(i),this.overrideMaterial!==null&&(this.scene.overrideMaterial=a),e.autoClear=r}},cn={name:`LuminosityHighPassShader`,uniforms:{tDiffuse:{value:null},luminosityThreshold:{value:1},smoothWidth:{value:1},defaultColor:{value:new I(0)},defaultOpacity:{value:0}},vertexShader:`

		varying vec2 vUv;

		void main() {

			vUv = uv;

			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

		}`,fragmentShader:`

		uniform sampler2D tDiffuse;
		uniform vec3 defaultColor;
		uniform float defaultOpacity;
		uniform float luminosityThreshold;
		uniform float smoothWidth;

		varying vec2 vUv;

		void main() {

			vec4 texel = clamp( texture2D( tDiffuse, vUv ), 0.0, 65504.0 ); // clamp to the half float range to prevent NaN, negative and infinite values from propagating

			float v = luminance( texel.xyz );

			vec4 outputColor = vec4( defaultColor.rgb, defaultOpacity );

			float alpha = smoothstep( luminosityThreshold, luminosityThreshold + smoothWidth, v );

			gl_FragColor = mix( outputColor, texel, alpha );

		}`},H=class e extends z{constructor(e,t=1,n,r){super(),this.strength=t,this.radius=n,this.threshold=r,this.resolution=e===void 0?new j(256,256):new j(e.x,e.y),this.clearColor=new I(0,0,0),this.needsSwap=!1,this.renderTargetsHorizontal=[],this.renderTargetsVertical=[],this.nMips=5;let i=Math.round(this.resolution.x/2),a=Math.round(this.resolution.y/2);this.renderTargetBright=new P(i,a,{type:M,depthBuffer:!1}),this.renderTargetBright.texture.name=`UnrealBloomPass.bright`,this.renderTargetBright.texture.generateMipmaps=!1;for(let e=0;e<this.nMips;e++){let t=new P(i,a,{type:M,depthBuffer:!1});t.texture.name=`UnrealBloomPass.h`+e,t.texture.generateMipmaps=!1,this.renderTargetsHorizontal.push(t);let n=new P(i,a,{type:M,depthBuffer:!1});n.texture.name=`UnrealBloomPass.v`+e,n.texture.generateMipmaps=!1,this.renderTargetsVertical.push(n),i=Math.round(i/2),a=Math.round(a/2)}let o=cn;this.highPassUniforms=F.clone(o.uniforms),this.highPassUniforms.luminosityThreshold.value=r,this.highPassUniforms.smoothWidth.value=.01,this.materialHighPassFilter=new C({uniforms:this.highPassUniforms,vertexShader:o.vertexShader,fragmentShader:o.fragmentShader}),this.separableBlurMaterials=[];let s=[6,10,14,18,22];i=Math.round(this.resolution.x/2),a=Math.round(this.resolution.y/2);for(let e=0;e<this.nMips;e++)this.separableBlurMaterials.push(this._getSeparableBlurMaterial(s[e])),this.separableBlurMaterials[e].uniforms.invSize.value=new j(1/i,1/a),i=Math.round(i/2),a=Math.round(a/2);this.compositeMaterial=this._getCompositeMaterial(this.nMips),this.compositeMaterial.uniforms.blurTexture1.value=this.renderTargetsVertical[0].texture,this.compositeMaterial.uniforms.blurTexture2.value=this.renderTargetsVertical[1].texture,this.compositeMaterial.uniforms.blurTexture3.value=this.renderTargetsVertical[2].texture,this.compositeMaterial.uniforms.blurTexture4.value=this.renderTargetsVertical[3].texture,this.compositeMaterial.uniforms.blurTexture5.value=this.renderTargetsVertical[4].texture,this.compositeMaterial.uniforms.bloomStrength.value=t,this.compositeMaterial.uniforms.bloomRadius.value=.1;let c=[1,.8,.6,.4,.2];this.compositeMaterial.uniforms.bloomFactors.value=c,this.bloomTintColors=[new D(1,1,1),new D(1,1,1),new D(1,1,1),new D(1,1,1),new D(1,1,1)],this.compositeMaterial.uniforms.bloomTintColors.value=this.bloomTintColors,this.copyUniforms=F.clone(R.uniforms),this.blendMaterial=new C({uniforms:this.copyUniforms,vertexShader:R.vertexShader,fragmentShader:R.fragmentShader,premultipliedAlpha:!0,blending:2,depthTest:!1,depthWrite:!1,transparent:!0}),this._oldClearColor=new I,this._oldClearAlpha=1,this._basic=new _,this._fsQuad=new B(null)}dispose(){for(let e=0;e<this.renderTargetsHorizontal.length;e++)this.renderTargetsHorizontal[e].dispose();for(let e=0;e<this.renderTargetsVertical.length;e++)this.renderTargetsVertical[e].dispose();this.renderTargetBright.dispose();for(let e=0;e<this.separableBlurMaterials.length;e++)this.separableBlurMaterials[e].dispose();this.materialHighPassFilter.dispose(),this.compositeMaterial.dispose(),this.blendMaterial.dispose(),this._basic.dispose(),this._fsQuad.dispose()}setSize(e,t){let n=Math.round(e/2),r=Math.round(t/2);this.renderTargetBright.setSize(n,r);for(let e=0;e<this.nMips;e++)this.renderTargetsHorizontal[e].setSize(n,r),this.renderTargetsVertical[e].setSize(n,r),this.separableBlurMaterials[e].uniforms.invSize.value=new j(1/n,1/r),n=Math.round(n/2),r=Math.round(r/2)}render(t,n,r,i,a){t.getClearColor(this._oldClearColor),this._oldClearAlpha=t.getClearAlpha();let o=t.autoClear;t.autoClear=!1,t.setClearColor(this.clearColor,0),a&&t.state.buffers.stencil.setTest(!1),this.renderToScreen&&(this._fsQuad.material=this._basic,this._basic.map=r.texture,t.setRenderTarget(null),t.clear(),this._fsQuad.render(t)),this.highPassUniforms.tDiffuse.value=r.texture,this.highPassUniforms.luminosityThreshold.value=this.threshold,this._fsQuad.material=this.materialHighPassFilter,t.setRenderTarget(this.renderTargetBright),t.clear(),this._fsQuad.render(t);let s=this.renderTargetBright;for(let n=0;n<this.nMips;n++)this._fsQuad.material=this.separableBlurMaterials[n],this.separableBlurMaterials[n].uniforms.colorTexture.value=s.texture,this.separableBlurMaterials[n].uniforms.direction.value=e.BlurDirectionX,t.setRenderTarget(this.renderTargetsHorizontal[n]),t.clear(),this._fsQuad.render(t),this.separableBlurMaterials[n].uniforms.colorTexture.value=this.renderTargetsHorizontal[n].texture,this.separableBlurMaterials[n].uniforms.direction.value=e.BlurDirectionY,t.setRenderTarget(this.renderTargetsVertical[n]),t.clear(),this._fsQuad.render(t),s=this.renderTargetsVertical[n];this._fsQuad.material=this.compositeMaterial,this.compositeMaterial.uniforms.bloomStrength.value=this.strength,this.compositeMaterial.uniforms.bloomRadius.value=this.radius,this.compositeMaterial.uniforms.bloomTintColors.value=this.bloomTintColors,t.setRenderTarget(this.renderTargetsHorizontal[0]),t.clear(),this._fsQuad.render(t),this._fsQuad.material=this.blendMaterial,this.copyUniforms.tDiffuse.value=this.renderTargetsHorizontal[0].texture,a&&t.state.buffers.stencil.setTest(!0),this.renderToScreen?(t.setRenderTarget(null),this._fsQuad.render(t)):(t.setRenderTarget(r),this._fsQuad.render(t)),t.setClearColor(this._oldClearColor,this._oldClearAlpha),t.autoClear=o}_getSeparableBlurMaterial(e){let t=[],n=e/3;for(let r=0;r<e;r++)t.push(.39894*Math.exp(-.5*r*r/(n*n))/n);let r=[],i=[];for(let n=1;n<e;n+=2){let a=t[n],o=n+1<e?t[n+1]:0,s=a+o;r.push((n*a+(n+1)*o)/s),i.push(s)}return new C({defines:{KERNEL_PAIRS:r.length},uniforms:{colorTexture:{value:null},invSize:{value:new j(.5,.5)},direction:{value:new j(.5,.5)},centerWeight:{value:t[0]},gaussianOffsets:{value:r},gaussianWeights:{value:i}},vertexShader:`

				varying vec2 vUv;

				void main() {

					vUv = uv;
					gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

				}`,fragmentShader:`

				#include <common>

				varying vec2 vUv;

				uniform sampler2D colorTexture;
				uniform vec2 invSize;
				uniform vec2 direction;
				uniform float centerWeight;
				uniform float gaussianOffsets[KERNEL_PAIRS];
				uniform float gaussianWeights[KERNEL_PAIRS];

				void main() {

					vec3 diffuseSum = texture2D( colorTexture, vUv ).rgb * centerWeight;

					for ( int i = 0; i < KERNEL_PAIRS; i ++ ) {

						vec2 uvOffset = direction * invSize * gaussianOffsets[ i ];
						vec3 sample1 = texture2D( colorTexture, vUv + uvOffset ).rgb;
						vec3 sample2 = texture2D( colorTexture, vUv - uvOffset ).rgb;
						diffuseSum += ( sample1 + sample2 ) * gaussianWeights[ i ];

					}

					gl_FragColor = vec4( diffuseSum, 1.0 );

				}`})}_getCompositeMaterial(e){return new C({defines:{NUM_MIPS:e},uniforms:{blurTexture1:{value:null},blurTexture2:{value:null},blurTexture3:{value:null},blurTexture4:{value:null},blurTexture5:{value:null},bloomStrength:{value:1},bloomFactors:{value:null},bloomTintColors:{value:null},bloomRadius:{value:0}},vertexShader:`

				varying vec2 vUv;

				void main() {

					vUv = uv;
					gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

				}`,fragmentShader:`

				varying vec2 vUv;

				uniform sampler2D blurTexture1;
				uniform sampler2D blurTexture2;
				uniform sampler2D blurTexture3;
				uniform sampler2D blurTexture4;
				uniform sampler2D blurTexture5;
				uniform float bloomStrength;
				uniform float bloomRadius;
				uniform float bloomFactors[NUM_MIPS];
				uniform vec3 bloomTintColors[NUM_MIPS];

				float lerpBloomFactor( const in float factor ) {

					float mirrorFactor = 1.2 - factor;
					return mix( factor, mirrorFactor, bloomRadius );

				}

				void main() {

					// 3.0 for backwards compatibility with previous alpha-based intensity
					vec3 bloom = 3.0 * bloomStrength * (
						lerpBloomFactor( bloomFactors[ 0 ] ) * bloomTintColors[ 0 ] * texture2D( blurTexture1, vUv ).rgb +
						lerpBloomFactor( bloomFactors[ 1 ] ) * bloomTintColors[ 1 ] * texture2D( blurTexture2, vUv ).rgb +
						lerpBloomFactor( bloomFactors[ 2 ] ) * bloomTintColors[ 2 ] * texture2D( blurTexture3, vUv ).rgb +
						lerpBloomFactor( bloomFactors[ 3 ] ) * bloomTintColors[ 3 ] * texture2D( blurTexture4, vUv ).rgb +
						lerpBloomFactor( bloomFactors[ 4 ] ) * bloomTintColors[ 4 ] * texture2D( blurTexture5, vUv ).rgb
					);

					float bloomAlpha = max( bloom.r, max( bloom.g, bloom.b ) );
					gl_FragColor = vec4( bloom, bloomAlpha );

				}`})}};H.BlurDirectionX=new j(1,0),H.BlurDirectionY=new j(0,1);var ln=`
uniform vec2 uHalf;
uniform vec3 uPlanet;
varying vec2 vUv;
${A}
float scatter(vec2 c) { return fract(sin(dot(c, vec2(127.1, 311.7))) * 43758.5453); }
vec3 stars(vec2 p, float cells, float bright) {
  vec2 c = floor(p * cells);
  vec2 at = vec2(scatter(c), scatter(c + 17.0)) * 0.7 + 0.15;
  float big = pow(scatter(c + 41.0), 14.0);
  float d = length(fract(p * cells) - at);
  vec3 tint = mix(vec3(1.0, 0.78, 0.6), vec3(0.65, 0.78, 1.0), scatter(c + 5.0));
  return tint * bright * (0.12 + big * 2.6) * exp(-d * d * (900.0 - 760.0 * big)) * step(0.45, scatter(c + 73.0));
}
void main() {
  vec2 p = (vUv * 2.0 - 1.0) * uHalf;
  vec3 q = vec3(p * 1.35, 3.0);
  vec3 bend = vec3(fbm(q * 1.4), fbm(q * 1.4 + 7.0), 0.0) - 0.5;
  float cloud = fbm(q * 1.5 + bend * 2.4);
  float wisps = fbm(q * 3.6 + bend * 3.4 + 21.0);
  float dust = smoothstep(0.42, 0.66, fbm(q * 2.4 - bend * 2.0 + 40.0));
  // A band across the picture, from the lower left to the upper right.
  float band = exp(-pow((p.y - 0.32 * p.x - 0.10 + bend.x * 0.5) / 0.36, 2.0));
  vec3 color = vec3(0.0035, 0.0032, 0.0105);
  color += vec3(0.115, 0.032, 0.20) * smoothstep(0.38, 0.74, cloud) * band * 1.25;
  color += vec3(0.016, 0.115, 0.15) * smoothstep(0.42, 0.72, wisps) * band;
  color += vec3(0.32, 0.085, 0.12) * pow(smoothstep(0.48, 0.80, cloud * 0.6 + wisps * 0.45), 2.0) * band * 1.2;
  color *= 1.0 - 0.72 * dust;
  float clear = 1.0 - 0.6 * dust * band;
  color += (stars(p, 30.0, 0.8) + stars(p + 9.0, 17.0, 1.1) + stars(p + 4.0, 7.0, 1.5)) * clear;

  // The planet, and its rings.
  vec2 o = (p - uPlanet.xy) / uPlanet.z;
  float tilt = 0.42;
  mat2 lean = mat2(cos(tilt), -sin(tilt), sin(tilt), cos(tilt));
  vec2 s = lean * o;
  vec3 sun = normalize(vec3(-0.80, 0.46, 0.38));
  float r = length(o);
  float soft = fwidth(r) * 1.2;
  if (r < 1.0 + soft) {
    vec3 n = vec3(o, sqrt(max(1.0 - r * r, 0.0)));
    vec3 along = vec3(s, n.z);
    float swirl = fbm(vec3(along.x * 1.6, along.y * 7.0, along.z * 1.6));
    float belts = noise(vec3(3.0, along.y * 7.5 + 0.55 * swirl, 1.0)) * 0.65 + noise(vec3(9.0, along.y * 19.0 + swirl, 5.0)) * 0.35;
    vec3 ground = mix(vec3(0.20, 0.10, 0.23), vec3(0.72, 0.45, 0.40), smoothstep(0.3, 0.7, belts));
    ground = mix(ground, vec3(0.86, 0.72, 0.62), smoothstep(0.62, 0.8, belts + 0.2 * swirl) * 0.7);
    float day = smoothstep(-0.08, 0.95, dot(n, sun));
    // The rings throw their shadow on it.
    float shade = smoothstep(0.05, 0.0, abs(s.y - 0.16) - 0.055) * step(0.0, n.z);
    vec3 planet = ground * day * 0.62 * (1.0 - 0.6 * shade);
    planet += vec3(0.42, 0.36, 0.95) * pow(1.0 - n.z, 3.5) * smoothstep(-0.3, 0.7, dot(n, sun)) * 0.8;
    color = mix(color, planet + vec3(0.004, 0.003, 0.010), smoothstep(1.0 + soft, 1.0 - soft, r));
  }
  vec2 flat_ = vec2(s.x, s.y / 0.235);
  float ring = length(flat_);
  if (ring > 1.28 && ring < 2.35) {
    float grooves = 0.55 * noise(vec3(ring * 26.0, 1.0, 1.0)) + 0.45 * noise(vec3(ring * 80.0, 5.0, 1.0));
    float thick = smoothstep(1.28, 1.36, ring) * smoothstep(2.35, 2.22, ring) * (0.35 + 0.75 * grooves);
    thick *= 1.0 - 0.9 * smoothstep(0.035, 0.012, abs(ring - 1.93));
    // Half of them is behind the planet, and the planet's shadow falls on them on the right.
    float hidden = step(0.0, s.y) * smoothstep(1.0 + soft, 1.0 - soft, r);
    vec2 across = o - dot(o, normalize(sun.xy)) * normalize(sun.xy);
    float dark = smoothstep(0.1, -0.25, dot(o, sun.xy)) * smoothstep(1.06, 0.86, length(across));
    vec3 ice = mix(vec3(0.52, 0.42, 0.44), vec3(0.80, 0.72, 0.68), grooves) * 0.42 * (1.0 - 0.93 * dark);
    color = mix(color, ice, clamp(thick, 0.0, 1.0) * 0.85 * (1.0 - hidden));
  }
  gl_FragColor = vec4(color, 1.0);
}
`,U=1.12,un=class{mesh;target=new P(1,1,{type:M});material=new C({vertexShader:`
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`,fragmentShader:ln,uniforms:{uHalf:{value:new j},uPlanet:{value:[0,0,1]},uNoise:E},depthTest:!1});constructor(){let e=new _({map:this.target.texture});e.depthWrite=!1,this.mesh=new d(new S(1,1),e),this.mesh.renderOrder=-10}draw(e,t,n,r,i,a){this.target.setSize(Math.round(t.x*U),Math.round(t.y*U));let{uHalf:o,uPlanet:s}=this.material.uniforms;o?.value.set(n/2*U,r/2*U),s&&(s.value=n>r?[.55,-.02,.235]:[.36,-.2,.24]);let c=new w,l=new d(new S(2,2),this.material);l.frustumCulled=!1,c.add(l),e.setRenderTarget(this.target),e.render(c,new x),e.setRenderTarget(null),l.geometry.dispose(),this.mesh.position.z=a-i,this.mesh.scale.set(n*U*i/a,r*U*i/a,1)}dispose(){this.target.dispose(),this.material.dispose(),this.mesh.geometry.dispose(),this.mesh.material.dispose()}},dn=new Float64Array(1),er=new Int32Array(dn.buffer);function tr(e,t=1e-4){t=Math.max(t,2**-52);let n=e.getIndex(),r=Object.values(e.attributes),i=0;for(let e of r)i+=e.itemSize;let a=r.length>0?r[0].count:0,o=n?n.count:a,s=t*.5,c=10**Math.log10(1/t),l=s*c,u=new Float64Array(a*i),d=0;for(let e of r){let t=e.itemSize;for(let n=0;n<a;n++)for(let r=0;r<t;r++){let t=Math.trunc(e.getComponent(n,r)*c+l)+0;u[n*i+d+r]=t===t?t:.5}d+=t}let f=1;for(;f<a*2;)f<<=1;let p=f-1,m=new Uint32Array(f).fill(0xffffffff),h=new Uint32Array(a).fill(0xffffffff),g=new Uint32Array(a),_=new Uint32Array(o),v=0;for(let e=0;e<o;e++){let t=n?n.getX(e):e,r=h[t];if(r===0xffffffff){let e=t*i,n=-0x7ee3623b;for(let t=0;t<i;t++)dn[0]=u[e+t],n^=er[0]^er[1],n=Math.imul(n,0x9e3779b1),n^=n>>>16;n=Math.imul(n,0x85ebca6b),n^=n>>>13,n=Math.imul(n,0xc2b2ae35),n^=n>>>16;let a=n&p;for(;;){let n=m[a];if(n===0xffffffff){g[v]=t,r=v++,m[a]=t;break}let o=n*i,s=!0;for(let t=0;t<i;t++)if(u[o+t]!==u[e+t]){s=!1;break}if(s){r=h[n];break}a=a+1&p}h[t]=r}_[e]=r}let y=g.subarray(0,v),b=new Map,x=e.clone();for(let t in e.attributes)x.setAttribute(t,nr(e.attributes[t],y,b));for(let t in e.morphAttributes)x.morphAttributes[t]=e.morphAttributes[t].map(e=>nr(e,y,b));return x.setIndex(v>65535?new ue(_.buffer,1):new ot(_,1)),x}function nr(e,t,n=new Map){let r=e.isInterleavedBufferAttribute,i=r?e.data:e,a=r?i.stride:e.itemSize,o=r?n.get(i):void 0;if(o===void 0){let s=new i.array.constructor(t.length*a);for(let e=0;e<t.length;e++)for(let n=0;n<a;n++)s[e*a+n]=i.array[t[e]*a+n];(o=r?new i.constructor(s,a,i.meshPerAttribute):new e.constructor(s,e.itemSize,e.normalized,e.meshPerAttribute)).setUsage(i.usage),r&&n.set(i,o)}let s=r?new e.constructor(o,e.itemSize,e.offset,e.normalized):o;return s.name=e.name,r||(s.gpuType=e.gpuType),s}var rr=new D(-.62,.58,.53).normalize();function ir(e){let t=new w,n=[],r=e=>{n.push(e),t.add(e)},i=(e,t)=>{let n=new _({color:e});return n.color.multiplyScalar(t),n},a=i(`#171038`,.9);a.side=1,r(new d(new g(10,24,16),a));let o=[[`#fff0da`,7,new D(-5,6,4),new D(4,1.2,3)],[`#8a6bff`,6,new D(7,2,-2),new D(.6,5,5)],[`#36d6d0`,4,new D(0,-7,2),new D(7,.5,4)],[`#dfe8ff`,5,new D(3,7,5),new D(2,.5,2)]];for(let[e,t,n,{x:a,y:s,z:c}]of o){let o=new d(new te(a,s,c),i(e,t));o.position.copy(n),r(o)}let s=new ct(e),{texture:c}=s.fromScene(t,.03);s.dispose();for(let{geometry:e,material:t}of n)e.dispose(),t.dispose();return c}function ar(e){let t=Float32Array.from({length:4096},e),n=(e,n,r)=>t[(e&15)+16*((n&15)+16*(r&15))],r=e=>e*e*(3-2*e);return(e,t,i)=>{let[a,o,s]=[Math.floor(e),Math.floor(t),Math.floor(i)],[c,l,u]=[r(e-a),r(t-o),r(i-s)],d=0;for(let e=0;e<8;e++){let[t,r,i]=[e&1,e>>1&1,e>>2],f=(t?c:1-c)*(r?l:1-l)*(i?u:1-u);d+=f*n(a+t,o+r,s+i)}return 2*d-1}}function W(e,t){let n=O(e*7907+3),r=ar(n),i=()=>{let[e,t]=[n()*2*Math.PI,2*n()-1],r=Math.sqrt(1-t*t);return[r*Math.cos(e),r*Math.sin(e),t]},a=Array.from({length:13},()=>({way:i(),wide:.16+.42*n()**2})),o=[.84+.16*n(),.9+.1*n(),.84+.16*n()],s=new p(1,t);s.deleteAttribute(`uv`),s.deleteAttribute(`normal`);let c=tr(s),l=c.getAttribute(`position`),u=new Float32Array(l.count),d=0;for(let e=0;e<l.count;e++){let[t,n,i]=[l.getX(e),l.getY(e),l.getZ(e)],s=1+.2*r(1.3*t+5,1.3*n,1.3*i)+.09*r(3*t,3*n+5,3*i);s+=.03*r(7*t,7*n,7*i+5);let c=0;for(let{way:e,wide:r}of a){let a=Math.acos(Math.min(Math.max(t*e[0]+n*e[1]+i*e[2],-1),1))/r;if(a>1.7)continue;let o=a<1?(1-a*a)*.3*r:0;c+=o,s+=.075*r*Math.exp(-(((a-1.03)/.2)**2))-o}u[e]=c,l.setXYZ(e,t*s*o[0],n*s*o[1],i*s*o[2]),d=Math.max(d,s)}return c.scale(1.08/d,1.08/d,1.08/d),c.setAttribute(`hollow`,new lt(u,1)),c.computeVertexNormals(),c}var or=`
attribute float hollow;
varying vec3 vPoint;
varying vec3 vNormal;
varying vec3 vPlace;
varying mat3 vTurn;
varying float vHollow;
varying float vHeat;
void main() {
  mat4 model = modelMatrix;
  vHeat = 0.0;
  #ifdef USE_INSTANCING
    model = modelMatrix * instanceMatrix;
  #endif
  #ifdef USE_INSTANCING_COLOR
    vHeat = instanceColor.r;
  #endif
  vPoint = position;
  vNormal = normal;
  vHollow = hollow;
  vTurn = mat3(normalize(model[0].xyz), normalize(model[1].xyz), normalize(model[2].xyz));
  vec4 place = model * vec4(position, 1.0);
  vPlace = place.xyz;
  gl_Position = projectionMatrix * viewMatrix * place;
}
`,sr=`
uniform vec3 uSun;
uniform float uSeed;
uniform float uMinus;
uniform float uChosen;
uniform float uWrong;
uniform float uHint;
uniform float uFog;
uniform float uTime;
varying vec3 vPoint;
varying vec3 vNormal;
varying vec3 vPlace;
varying mat3 vTurn;
varying float vHollow;
varying float vHeat;
${A}
/** Fine relief, that the shape is too coarse for. */
float relief(vec3 p) {
  float grain = noise(p * 9.0) * 0.5 + noise(p * 19.0) * 0.28 + noise(p * 41.0) * 0.16;
  float pits = noise(p * 6.0 + 20.0);
  return grain - 0.55 * smoothstep(0.62, 0.8, pits);
}
void main() {
  vec3 p = vPoint + uSeed * 3.7;
  float e = 0.012;
  float here = relief(p);
  vec3 slope = vec3(relief(p + vec3(e, 0, 0)), relief(p + vec3(0, e, 0)), relief(p + vec3(0, 0, e))) - here;
  vec3 n = normalize(vNormal);
  slope = slope / e * 0.055;
  n = normalize(n - (slope - dot(slope, n) * n));
  vec3 normal = normalize(vTurn * n);
  vec3 eye = normalize(cameraPosition - vPlace);

  // Grey rock with browner and paler patches, and darker dust in the hollows.
  float patches = fbm(p * 1.7);
  vec3 ground = mix(vec3(0.15, 0.13, 0.12), vec3(0.37, 0.335, 0.305), smoothstep(0.32, 0.62, patches));
  ground = mix(ground, vec3(0.34, 0.24, 0.17), smoothstep(0.5, 0.7, noise(p * 2.6 + 9.0)) * 0.55);
  ground *= 0.62 + 0.62 * here;
  ground *= 1.0 - 0.75 * smoothstep(0.0, 0.1, vHollow) * 0.7;
  ground = mix(ground, ground * vec3(1.35, 0.52, 0.42), uMinus);

  float sun = max(dot(normal, uSun), 0.0);
  // The shape itself turns away from the Sun, whatever its fine relief does.
  sun *= smoothstep(-0.12, 0.18, dot(normalize(vTurn * normalize(vNormal)), uSun));
  float edge = pow(1.0 - max(dot(normal, eye), 0.0), 3.0);
  vec3 light = vec3(2.75, 2.4, 2.0) * sun;
  // The glow of the nebula from behind on the right, and of the ship from below.
  light += vec3(0.30, 0.20, 0.62) * (0.35 + 0.65 * max(dot(normal, normalize(vec3(0.8, 0.25, -0.3))), 0.0));
  light += vec3(0.10, 0.34, 0.36) * max(-normal.y, 0.0);
  vec3 color = ground * light;
  color += vec3(0.34, 0.22, 0.85) * edge * max(dot(normal, normalize(vec3(0.85, 0.1, -0.2))), 0.0) * 1.3;

  // Those that take away are hot inside, and it shows through their cracks.
  float crack = abs(noise(p * 2.3 + 0.7 * patches) - 0.5) + 0.35 * abs(noise(p * 5.2) - 0.5);
  float glowing = smoothstep(0.085, 0.0, crack);
  float breath = 0.85 + 0.15 * sin(uTime * 1.6 + uSeed);
  color += uMinus * breath * (vec3(3.4, 0.55, 0.10) * glowing + vec3(0.5, 0.05, 0.02) * smoothstep(0.25, 0.0, crack));

  color += uChosen * (vec3(1.5, 0.72, 0.06) * edge * 1.5 + vec3(0.10, 0.055, 0.005));
  color += uHint * (vec3(1.5, 0.95, 0.25) * edge * 1.6 + vec3(0.20, 0.13, 0.03));
  color += uWrong * (vec3(1.6, 0.12, 0.06) * edge * 1.6 + vec3(0.22, 0.02, 0.01));
  // A piece of one that has just burst.
  color += vHeat * mix(vec3(1.2, 0.16, 0.02), vec3(1.7, 0.75, 0.2), vHeat) * (0.35 + 0.9 * smoothstep(0.45, 0.65, patches));

  float far = clamp((-vPlace.z - 0.6) / 9.0, 0.0, 1.0) * uFog;
  color = mix(color, vec3(0.03, 0.024, 0.07), 0.78 * pow(far, 0.42));
  gl_FragColor = vec4(color, 1.0);
}
`,cr=e=>new C({vertexShader:or,fragmentShader:sr,uniforms:{uSun:{value:rr},uSeed:{value:e},uMinus:{value:0},uChosen:{value:0},uWrong:{value:0},uHint:{value:0},uFog:{value:1},uTime:{value:0},uNoise:E}}),G=`
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`,lr=`
uniform float uAge;
uniform float uSeed;
uniform vec3 uTint;
varying vec2 vUv;
${A}
void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  float open = 1.0 - pow(1.0 - uAge, 3.2);
  float wide = 0.16 + 0.60 * open;
  vec3 q = vec3(p * (2.6 - 1.2 * open), uSeed * 5.0 + uAge * 1.1);
  float rolls = fbm(q * 1.7 + 0.9 * fbm(q * 2.3));
  float d = r / wide + (0.5 - rolls) * 1.9;
  float body = smoothstep(1.0, 0.25, d) * smoothstep(1.0, 0.72, r);
  float heat = clamp((1.15 - d) * (1.0 - uAge * 1.75) + (rolls - 0.5) * 1.1 * (1.0 - uAge), 0.0, 1.0);
  vec3 fire = mix(vec3(0.75, 0.06, 0.01), vec3(2.3, 0.62, 0.08), smoothstep(0.1, 0.5, heat));
  fire = mix(fire, vec3(2.0, 1.25, 0.5), smoothstep(0.5, 0.95, heat));
  vec3 smoke = mix(vec3(0.030, 0.026, 0.045), vec3(0.085, 0.07, 0.10), rolls);
  float glow = smoothstep(0.02, 0.35, heat);
  float thick = body * pow(1.0 - uAge, 1.3) * 0.85;
  vec3 color = (fire * glow + smoke) * thick;
  // The first light, which is gone at once.
  color += uTint * exp(-r * r * 9.0) * 0.55 * pow(max(1.0 - uAge * 5.0, 0.0), 2.0);
  gl_FragColor = vec4(color, thick * (1.0 - 0.7 * glow));
}
`,ur=`
uniform float uAge;
uniform vec3 uTint;
varying vec2 vUv;
void main() {
  float r = length(vUv * 2.0 - 1.0);
  float ahead = r - 0.95 * (1.0 - pow(1.0 - uAge, 2.4));
  float front = exp(-pow(ahead / 0.016, 2.0)) + (ahead < 0.0 ? 0.32 * exp(ahead / 0.09) : 0.0);
  gl_FragColor = vec4(uTint * front * 1.5 * pow(1.0 - uAge, 2.0) * smoothstep(1.0, 0.94, r), 1.0);
}
`,dr=`
attribute vec3 way;
uniform float uAge;
uniform float uPixels;
varying float vHeat;
varying float vLight;
void main() {
  // At first they are all in one place, where together they would dazzle.
  vLight = smoothstep(0.0, 0.09, uAge);
  float speed = length(way);
  vec3 p = way * (1.0 - exp(-uAge * 3.2)) / 1.6;
  vHeat = pow(max(1.0 - uAge * (0.7 + 0.5 * fract(speed * 37.0)), 0.0), 1.5);
  vec4 eye = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * eye;
  gl_PointSize = uPixels * (0.007 + 0.007 * fract(speed * 91.0)) * (0.35 + 0.65 * vHeat) / -eye.z;
}
`,ei=`
varying float vHeat;
varying float vLight;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  vec3 color = mix(vec3(2.2, 0.35, 0.05), vec3(3.0, 2.0, 0.9), vHeat);
  gl_FragColor = vec4(color * vHeat * vLight * smoothstep(1.0, 0.2, d), 1.0);
}
`,ti=1.25,ni=90,ri=20,ii=8,ai=class{group=new t;all;stones;next=0;matrix=new l;turn=new u;place=new D;scale=new D;heat=new I;constructor(){let e=new S(2,2),n={transparent:!0,depthWrite:!1,blending:2};this.all=Array.from({length:ii},(r,i)=>{let a=O(i*31+5),o=()=>{let[e,t]=[a()*2*Math.PI,2*a()-1],n=Math.sqrt(1-t*t);return new D(n*Math.cos(e),n*Math.sin(e),t)},c=()=>({value:new I(1,1,1)}),l=new C({vertexShader:G,fragmentShader:lr,uniforms:{uAge:{value:0},uSeed:{value:i},uTint:c(),uNoise:E},transparent:!0,depthWrite:!1,depthTest:!1,blending:5,blendSrc:201,blendDst:205}),u=new C({vertexShader:G,fragmentShader:ur,...n,uniforms:{uAge:{value:0},uTint:c()}}),f=new C({vertexShader:dr,fragmentShader:ei,...n,uniforms:{uAge:{value:0},uPixels:{value:1}}}),p=new v,m=new Float32Array(270);for(let e=0;e<ni;e++)o().multiplyScalar(.7+3.4*a()**2).toArray(m,e*3);p.setAttribute(`position`,new lt(new Float32Array(270),3)),p.setAttribute(`way`,new lt(m,3));let h=new t,g=new d(e,l);g.scale.setScalar(2.1),g.renderOrder=5;let _=new d(e,u);_.renderOrder=6;let y=new s(p,f);return y.frustumCulled=!1,y.renderOrder=7,h.add(g,_,y),h.visible=!1,this.group.add(h),{group:h,fire:l,wave:u,sparks:f,ring:_,pieces:Array.from({length:ri},()=>{let e=a()**1.8;return{way:o().multiplyScalar(.8+1.9*(1-e)*a()+.3),axis:o(),spin:2+7*a(),size:.06+.22*e}}),at:new D,start:-99,size:1,stony:!0}}),this.stones=new h(W(77,5),cr(77),160),this.stones.frustumCulled=!1,this.group.add(this.stones);for(let e=0;e<160;e++)this.stones.setColorAt(e,this.heat.setRGB(0,0,0))}start(e,t,n,r,i){let a=this.all[this.next++%ii];if(!a)return;a.at.set(e.x,e.y,e.z),Object.assign(a,{start:r,size:t,stony:i});for(let e of[a.fire,a.wave])e.uniforms.uTint?.value.copy(n);let o=a.fire.uniforms.uSeed;o&&(o.value=this.next%17),a.ring.rotation.set(-.9+.5*Math.sin(this.next*2.1),.5*Math.sin(this.next*3.7),0)}update(e,t,n){for(let[r,i]of this.all.entries()){let a=e-i.start,o=a/ti,s=o>=0&&o<1;if(i.group.visible=s,s){i.group.position.copy(i.at),i.group.scale.setScalar(i.size);for(let{uniforms:e}of[i.fire,i.sparks])e.uAge&&(e.uAge.value=o);let{uAge:e}=i.wave.uniforms;e&&(e.value=Math.min(o*1.7,1)),i.ring.scale.setScalar(n?0:2.6);let{uPixels:r}=i.sparks.uniforms;r&&(r.value=n?0:t)}for(let[e,{way:t,axis:c,spin:l,size:u}]of i.pieces.entries()){let d=(1-Math.exp(-a*1.7))/1.1,f=Math.max(1-Math.max(o-.25,0)/.55,0),p=s&&i.stony&&!n?u*f*i.size:0;this.place.copy(t).multiplyScalar(d*i.size).add(i.at),this.turn.setFromAxisAngle(c,l*a),this.matrix.compose(this.place,this.turn,this.scale.setScalar(p));let m=r*ri+e;this.stones.setMatrixAt(m,this.matrix),this.stones.setColorAt(m,this.heat.setRGB(Math.max(1-a/.7,0)**1.5,0,0))}}this.stones.instanceMatrix.needsUpdate=!0,this.stones.instanceColor&&(this.stones.instanceColor.needsUpdate=!0)}},oi=`
uniform vec3 uTint;
varying vec2 vUv;
void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float along = smoothstep(-1.0, 0.55, p.y) * smoothstep(1.0, 0.8, p.y);
  float core = exp(-pow(p.x / 0.13, 2.0));
  float halo = exp(-pow(p.x / 0.42, 2.0));
  gl_FragColor = vec4((vec3(3.4) * core + uTint * halo * 1.6) * along, 1.0);
}
`,si=`
uniform float uTime;
uniform float uLong;
uniform float uSeed;
uniform float uLight;
uniform vec3 uTint;
varying vec2 vUv;
${A}
float path(float x, float t) {
  return (noise(vec3(x * 13.0, t * 5.0, uSeed)) - 0.5) + 0.5 * (noise(vec3(x * 34.0, t * 9.0, uSeed + 5.0)) - 0.5);
}
void main() {
  float x = vUv.y * uLong;
  float y = (vUv.x - 0.5) * 2.0;
  float held = smoothstep(0.0, 0.16, vUv.y) * smoothstep(1.0, 0.84, vUv.y);
  float one = abs(y - path(x, uTime) * 0.95 * held);
  float two = abs(y - path(x + 40.0, uTime * 0.8) * 1.25 * held);
  float line = exp(-pow(one / 0.05, 2.0)) * 2.2 + 0.32 * exp(-one / 0.13) + 0.55 * exp(-pow(two / 0.04, 2.0));
  gl_FragColor = vec4(uTint * line * uLight * smoothstep(1.0, 0.6, abs(y)), 1.0);
}
`;function ci(e,t,n,r){e.position.set((t.x+n.x)/2,(t.y+n.y)/2,(t.z+n.z)/2);let[i,a,o]=[n.x-t.x,n.y-t.y,n.z-t.z],s=Math.hypot(i,a);e.rotation.set(0,0,Math.atan2(-i,a)),e.rotateX(Math.atan2(o,s)),e.scale.set(r,Math.hypot(s,o),1)}var li=class{group=new t;bolts;arcs;next=0;constructor(){let e=new S(1,1),t=(t,n)=>{let r=new d(e,new C({vertexShader:G,fragmentShader:t,uniforms:n,transparent:!0,depthWrite:!1,blending:2}));return r.visible=!1,this.group.add(r),r},n={x:0,y:0,z:0};this.bolts=Array.from({length:20},()=>({mesh:t(oi,{uTint:{value:new I}}),from:n,to:n,start:-9,seconds:1,long:.1,wide:.03})),this.arcs=Array.from({length:8},(e,n)=>t(si,{uTime:{value:0},uLong:{value:1},uSeed:{value:n*3.1},uLight:{value:1},uTint:{value:new I},uNoise:E}))}shoot(e,t){let n=this.bolts[this.next++%this.bolts.length];n&&(Object.assign(n,e),n.mesh.material.uniforms.uTint?.value.copy(t))}join(e,t,n,r){for(let[i,a]of this.arcs.entries()){let[o,s]=[e[i],e[i+1]];if(a.visible=o!==void 0&&s!==void 0&&n>.01,!o||!s||!a.visible)continue;ci(a,o,s,.11);let{uTime:c,uLong:l,uLight:u,uTint:d}=a.material.uniforms;c&&(c.value=r),l&&(l.value=a.scale.y),u&&(u.value=n),d?.value.copy(t)}}update(e){for(let{mesh:t,from:n,to:r,start:i,seconds:a,long:o,wide:s}of this.bolts){let c=(e-i)/a;if(t.visible=c>0&&c<1,!t.visible)continue;let l=Math.hypot(r.x-n.x,r.y-n.y,r.z-n.z),u=e=>({x:n.x+(r.x-n.x)*e,y:n.y+(r.y-n.y)*e,z:n.z+(r.z-n.z)*e});ci(t,u(Math.max(c-o/l,0)),u(c),s)}}},ui=`
uniform float uTime;
uniform float uLight;
uniform vec3 uTint;
varying vec2 vUv;
void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  float turn = atan(p.y, p.x) / 6.2831853;
  float soft = fwidth(r);
  float thin = smoothstep(0.012 + soft, 0.012, abs(r - 0.80));
  float arcs = smoothstep(0.022 + soft, 0.022, abs(r - 0.91));
  float part = abs(fract(turn * 4.0 + uTime * 0.16) - 0.5);
  arcs *= smoothstep(0.30, 0.28, part);
  float light = 0.45 * thin + arcs;
  gl_FragColor = vec4(uTint * light * uLight, 1.0);
}
`,di=()=>{let e=new d(new S(2,2),new C({vertexShader:G,fragmentShader:ui,uniforms:{uTime:{value:0},uLight:{value:0},uTint:{value:new I}},transparent:!0,depthWrite:!1,depthTest:!1,blending:2}));return e.renderOrder=4,e};function K(e,t){let n=new _({color:e});return n.color.multiplyScalar(t),n}function q(e){let n=new t;for(let[t,r,i,a]of e){let e=new d(t,r);i&&e.position.set(...i),a&&e.rotation.set(...a),n.add(e)}return n}function J(e,t,n){let r=new m(e,{depth:t,bevelEnabled:!0,bevelThickness:n,bevelSize:n,bevelSegments:5,curveSegments:28});return r.translate(0,0,-t/2),r}function ea(){let e=new T;return e.moveTo(-.44,.1),e.quadraticCurveTo(-.47,.42,-.45,.62),e.quadraticCurveTo(-.43,.68,-.37,.64),e.quadraticCurveTo(-.27,.56,-.17,.45),e.quadraticCurveTo(0,.5,.17,.45),e.quadraticCurveTo(.27,.56,.37,.64),e.quadraticCurveTo(.43,.68,.45,.62),e.quadraticCurveTo(.47,.42,.44,.1),e.bezierCurveTo(.5,-.24,.3,-.46,0,-.46),e.bezierCurveTo(-.3,-.46,-.5,-.24,-.44,.1),e}var ta=`
uniform float uShare;
uniform float uHot;
uniform float uTime;
varying vec2 vUv;
void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  float turn = fract(atan(p.x, p.y) / 6.2831853);
  float soft = fwidth(r);
  float band = smoothstep(0.80 - soft, 0.80 + soft, r) * smoothstep(0.96 + soft, 0.96 - soft, r);
  float lit = smoothstep(uShare + 0.004, uShare - 0.004, turn) * step(0.001, uShare);
  float marks = 0.75 + 0.25 * smoothstep(0.06, 0.12, abs(fract(turn * 24.0) - 0.5));
  vec3 gold = mix(vec3(1.35, 0.56, 0.03), vec3(1.7, 0.10, 0.03), uHot);
  vec3 color = mix(vec3(0.05, 0.09, 0.16), gold * marks, lit) * band;
  // Dark glass behind the number.
  float glass = smoothstep(0.80 + soft, 0.80 - soft, r);
  color += glass * (vec3(0.006, 0.008, 0.028) + vec3(0.03, 0.05, 0.11) * pow(r, 5.0) + uHot * vec3(0.12, 0.0, 0.0));
  float alpha = smoothstep(1.0, 1.0 - 2.0 * soft, r);
  gl_FragColor = vec4(color, alpha);
}
`,na=`
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`,ra=`
uniform float uTime;
uniform float uPower;
varying vec2 vUv;
void main() {
  float x = (vUv.x - 0.5) * 2.0;
  float y = clamp(1.0 - vUv.y, 0.0, 1.0);
  float wave = 0.9 + 0.1 * sin(uTime * 23.0 + y * 9.0);
  float wide = mix(0.62, 0.05, pow(y, 0.7)) * wave;
  float body = exp(-pow(x / wide, 2.0) * 2.2) * smoothstep(1.0, 0.25, y / uPower);
  vec3 color = mix(vec3(0.25, 0.75, 3.0), vec3(2.6, 3.0, 3.4), body * smoothstep(0.5, 0.0, y)) * body;
  gl_FragColor = vec4(color, 1.0);
}
`;function ia(){let e=new L({color:`#6a4be0`,metalness:.55,roughness:.32,clearcoat:1,clearcoatRoughness:.12}),i=new n({color:`#9ea4c4`,metalness:.9,roughness:.42}),o=new n({color:`#23203c`,metalness:.7,roughness:.42}),s=new n({color:`#ff8fc4`,metalness:.1,roughness:.5}),c=K(`#6fc3ff`,2.2),l=new C({vertexShader:na,fragmentShader:ta,uniforms:{uShare:{value:0},uHot:{value:0},uTime:{value:0}},transparent:!0}),u=new C({vertexShader:na,fragmentShader:ra,uniforms:{uTime:{value:0},uPower:{value:.8}},transparent:!0,depthWrite:!1,blending:2}),d=new t;d.add(q([[J(ea(),.16,.05),e]]));let f=new T;f.moveTo(-.08,-.1),f.quadraticCurveTo(-.09,.06,-.06,.12),f.quadraticCurveTo(.02,.05,.08,-.05),f.closePath();let p=new T;p.moveTo(0,.2),p.lineTo(.3,.04),p.quadraticCurveTo(.34,0,.33,-.1),p.lineTo(.3,-.22),p.lineTo(0,-.12),p.closePath();let m=new r(.045,.3,8,20),h=new a(.068,.075,.14,24),g=new k(.056,.011,10,28),_=new S(.2,.34);for(let t of[-1,1]){let n=q([[J(f,.02,.012),s,[.34,.48,.13],[0,0,-.18]],[J(p,.05,.022),e,[.4,-.02,-.04]],[m,i,[.72,.1,-.05],[-.25,0,0]],[h,o,[.72,-.05,-.02],[-.25,0,0]],[g,c,[.72,.17,-.07],[Math.PI/2-.25,0,0]],[g,c,[.72,.23,-.085],[Math.PI/2-.25,0,0]],[_,u,[.24,-.6,-.06]]]);n.scale.x=t,d.add(n)}return d.add(q([[new k(.375,.03,20,72),i,[0,-.02,.13]],[new S(.74,.74),l,[0,-.02,.14]]])),{group:d,ring:l,flame:u,trim:c}}function aa(){let e=new T;e.moveTo(-.5,-.24),e.lineTo(.42,-.24),e.quadraticCurveTo(.5,-.24,.5,-.16),e.lineTo(.5,.2),e.quadraticCurveTo(.48,.3,.38,.27),e.closePath();for(let[t,n,r]of[[.27,.04,.085],[.02,-.1,.065],[.33,-.15,.05]]){let i=new c;i.absarc(t,n,r,0,2*Math.PI,!0),e.holes.push(i)}let t=new n({color:`#ffc524`,roughness:.42});return t.emissive.set(`#a85a00`),t.emissiveIntensity=.55,new d(J(e,.34,.035),t)}var oa=`
uniform float uTime;
varying vec2 vUv;
void main() {
  // At an edge it can be read from just outside of the sheet.
  float y = clamp(vUv.y, 0.0, 1.0);
  float rings = 0.7 + 0.3 * sin(y * 40.0 + uTime * 5.0);
  gl_FragColor = vec4(vec3(0.35, 1.1, 0.85) * rings * pow(y, 1.6) * 0.32, 1.0);
}
`;function sa(e){let r=new L({color:`#e8588f`,metalness:.5,roughness:.3,clearcoat:1,clearcoatRoughness:.15}),i=new n({color:`#2a2540`,metalness:.75,roughness:.35}),s=new n({color:`#a9b1cc`,metalness:.35,roughness:.5}),c=new n({color:`#ff9cc8`,roughness:.5}),l=K(`#ffd23c`,1.5),u=[[0,-.13],[.2,-.13],[.4,-.07],[.49,-.015],[.5,.012],[.46,.045],[.3,.1],[.24,.12],[0,.12]].map(([e,t])=>new j(e,t)),f=q([[new o(u,72),r],[new k(.27,.028,14,56),i,[0,.105,0],[Math.PI/2,0,0]]]),p=new g(1,36,24),m=new t,h=(e,t,n,r=0)=>{let i=new d(p,e);i.position.set(t[0]??0,t[1]??0,t[2]??0),i.scale.set(n[0]??1,n[1]??1,n[2]??1),i.rotation.z=r,m.add(i)};h(s,[0,0,0],[.215,.195,.19]),h(s,[0,-.045,.14],[.1,.075,.1]),h(c,[0,-.02,.245],[.032,.026,.024]);for(let e of[-1,1])h(s,[e*.2,.19,-.02],[.145,.145,.04]),h(c,[e*.2,.19,.012],[.105,.105,.02]),h(i,[e*.085,.045,.155],[.062,.066,.034]),h(l,[e*.085,.045,.178],[.038,.044,.022]);let _=new a(.0045,.0045,.24,6);for(let e of[-1,1])for(let t of[-.14,.14]){let n=new d(_,i);n.position.set(e*.2,-.05+t*.16,.18),n.rotation.z=Math.PI/2+e*t,m.add(n)}m.position.y=.27,f.add(m);let v=new L({color:`#9fd8ff`,metalness:0,roughness:.05,transparent:!0,opacity:.16,side:2,depthWrite:!1}),y=new d(new g(.275,40,20,0,2*Math.PI,0,Math.PI/2),v);y.position.y=.11,y.scale.y=1.12,f.add(y);let b=Array.from({length:12},(e,t)=>t/12*2*Math.PI);for(let t of b){let n=new d(p,K(`#6ff0ff`,1.7));n.scale.setScalar(.017),n.position.set(.47*Math.cos(t),.052,.47*Math.sin(t)),e===0&&f.add(n)}let x=Array.from({length:e},(t,n)=>{let r=new d(p,K(`#ffcf3a`,2.4)),i=Math.PI/2-(n-(e-1)/2)*.42;return r.scale.setScalar(.043),r.position.set(.485*Math.cos(i),.01,.485*Math.sin(i)),f.add(r),r}),S=new d(new a(.13,.27,.42,40,1,!0),new C({vertexShader:na,fragmentShader:oa,uniforms:{uTime:{value:0}},transparent:!0,depthWrite:!1,blending:2,side:2}));S.position.y=-.33;let w=aa();return w.scale.setScalar(.36),w.position.y=-.4,f.add(S,w),{group:f,head:m,beam:S,cheese:w,lights:x}}var[ca,la,ua]=[1.5,1,.25],da=.021,eo=60,to=class{now;times=[];constructor(e){this.now=Math.min(e,ca)}frame(e){if(this.times.push(e),this.times.length<eo)return;let t=this.times.sort((e,t)=>e-t)[eo/2]??0;this.times=[],t>da&&(this.now=Math.max(this.now-ua,Math.min(this.now,la)))}},Y={bolt:new I(.35,1,1.5),arc:new I(.85,.62,2),gold:new I(1.8,.85,.1),wrong:new I(2.4,.3,.16),rock:new I(1.5,1.05,.6),mouse:new I(1.6,.6,1.3)},no=.13,X={slow:.85,quick:.42},ro=6,io=90,ao=.27,oo=.125,so=.195,Z=e=>Math.min(Math.max(e,0),1),Q=(e,t)=>1-Math.exp(-t/e),$=({uniforms:e},t,n)=>{let r=e[t];r&&(r.value=n)},co=({round:e})=>e===2,lo=class{gl;composer;bloom;scene=new w;camera=new b(40,1,.05,40);backdrop=new un;mirror;shapes=Array.from({length:ro},(e,t)=>W(t+1,26));far;farSpots;blasts=new ai;beams=new li;ship=ia();craft=new t;mice;big;falling;bodies=new Map;wave=null;events=[];step=0;stepAt=0;share=0;shake=0;recoil=0;lean=0;unit=1;size=``;sharpness=new to(window.devicePixelRatio);hand={matrix:new l,turn:new u,place:new D,scale:new D};constructor(e){this.gl=new ut({canvas:e,antialias:!1,powerPreference:`high-performance`}),this.gl.toneMapping=4,this.gl.toneMappingExposure=1.12,this.mirror=ir(this.gl),this.scene.environment=this.mirror,this.scene.environmentIntensity=.75;let t=new i(`#fff1de`,3.4);t.position.copy(rr),this.scene.add(t,new f(`#5a4bb0`,`#1c6f74`,.9),this.camera),this.camera.add(this.backdrop.mesh);let n=O(1979);this.far=new h(W(40,7),cr(40),io),this.far.frustumCulled=!1,this.farSpots=Array.from({length:io},()=>{let e=n()*2*Math.PI,t=.55+2.6*Math.sqrt(n());return{x:t*1.5*Math.cos(e),y:t*.8*Math.sin(e),z:n(),size:.018+.1*n()**3,axis:new D(n()-.5,n()-.5,n()-.5).normalize()}}),this.mice=Array.from({length:4},()=>sa(0)),this.big=sa(4),this.falling=[aa(),aa()],this.craft.add(this.ship.group),this.scene.add(this.far,this.craft,this.beams.group,this.blasts.group,this.big.group,...this.mice.map(({group:e})=>e),...this.falling),this.big.beam.visible=!1,this.big.cheese.visible=!1;let r=new P(1,1,{type:M,samples:4});this.composer=new an(this.gl,r),this.bloom=new H(new j(1,1),.3,.45,1),this.composer.addPass(new sn(this.scene,this.camera)),this.composer.addPass(this.bloom),this.composer.addPass(new on)}dispose(){this.scene.traverse(e=>{if(e instanceof d){e.geometry.dispose();for(let t of[e.material].flat())t.dispose()}});for(let e of this.shapes)e.dispose();this.backdrop.dispose(),this.mirror.dispose(),this.bloom.dispose(),this.composer.dispose(),this.gl.dispose(),this.gl.forceContextLoss()}fit(e){let{clientWidth:t,clientHeight:n}=this.gl.domElement,r=this.sharpness.now,i=`${t} ${n} ${r}`;if(i===this.size||t===0||n===0)return;this.size=i,this.unit=Math.min(n/e.height,t/e.width);let a=n/this.unit,o=rt(e.height);this.camera.fov=2*Math.atan(a/2/o)*180/Math.PI,this.camera.aspect=t/n,this.camera.position.set(0,0,o),this.camera.updateProjectionMatrix(),this.gl.setPixelRatio(r),this.gl.setSize(t,n,!1),this.composer.setPixelRatio(r),this.composer.setSize(t,n);let s=this.gl.getDrawingBufferSize(new j);this.backdrop.draw(this.gl,s,t/this.unit,a,30,o)}draw(e,t,n){this.sharpness.frame(n),this.fit(e.layout);let{game:r,calm:i}=e,a=r.stage===`playing`?r.puzzle:null;this.notice(a,e,t),this.march(a,e,t),this.drift(i?0:t),this.asteroids(a,e,t,n),this.fly(a,e,t,n),this.saucers(a,e,t),this.cheese(e,t),this.beams.update(t),this.blasts.update(t,this.gl.getDrawingBufferSize(new j).y,i),this.shake=Math.max(this.shake-n/.4,0);let o=i?0:.006*this.shake**2;this.camera.position.x=o*Math.sin(t*47),this.camera.position.y=o*Math.sin(t*61+1);let s=i?0:t;this.backdrop.mesh.position.x=.35*Math.sin(s*.05),this.backdrop.mesh.position.y=.25*Math.sin(s*.037),this.events=this.events.filter(({at:e})=>t-e<nt+.2),this.composer.render(n)}notice(e,t,n){let r=this.wave;if(this.wave=e,e===r)return;let i=!e||!r||r.problem!==e.problem||r.nextId>e.nextId;if(i){for(let e of this.bodies.values())this.remove(e);this.bodies.clear(),this.events=[]}else if(e.last&&e.last!==r.last){let i=e.done>r.done,a=r.done,o=this.mouseSpot(t,a);this.events.push({shot:e.last,hit:i,at:n,nth:a,target:o,struck:!1}),i?this.volley(e.last,t,o,n):this.shake=.6}if(!e)return;let a=0;for(let t of e.rocks){if(this.bodies.has(t.id))continue;let r=i?0:N-.25;this.bodies.set(t.id,this.add(t,e.seed,n+r+no*a++))}}add(e,t,n){let r=ne(e.id+t,e.lane,n),i=cr((e.id*7+t)%23);$(i,`uMinus`,+(e.n<0));let a=new d(this.shapes[(e.id+t)%ro],i),o=di();return this.scene.add(a,o),{rock:e,path:r,mesh:a,material:i,reticle:o,at:{x:0,y:0,z:-9},chosen:0,since:0,dies:1/0}}remove({mesh:e,material:t,reticle:n}){this.scene.remove(e,n),t.dispose(),n.geometry.dispose(),n.material.dispose()}gun(e){let{x:t,y:n}=this.craft.position,r=this.craft.scale.x;return{x:t+e*.72*r,y:n+.3*r,z:-.02}}volley({rocks:e},t,n,r){for(let[t,{id:n}]of e.entries()){let e=this.bodies.get(n);if(!e)continue;let i=r+ee*t;e.dies=i+at;for(let t of[-1,1]){let n={from:this.gun(t),to:{...e.at},start:i,seconds:at,long:.2,wide:.055};this.beams.shoot(n,Y.bolt)}}let i={...n,z:-.3};for(let e of[-1,1]){let t=this.gun(e),n=r+N-.17;this.beams.shoot({from:t,to:i,start:n,seconds:.17,long:.3,wide:.085},Y.gold)}this.recoil=+!t.calm}march(e,{onStep:t},n){let r=e?.problem.goals.length??1,i=e?r-e.done:1,a=e?X.slow+(X.quick-X.slow)*(1-i/r):X.slow;n-this.stepAt<a||(this.stepAt=n,this.step++,e&&i>0&&t(this.step))}drift(e){let{matrix:t,turn:n,place:r,scale:i}=this.hand;for(let[a,{x:o,y:s,z:c,size:l,axis:u}]of this.farSpots.entries()){let d=(c+e*.011)%1,f=Z(d/.15)*Z((1-d)/.12);r.set(o,s,-14+11.8*d),n.setFromAxisAngle(u,c*20+e*(.1+.25*c)),this.far.setMatrixAt(a,t.compose(r,n,i.setScalar(l*f*1.7)))}this.far.instanceMatrix.needsUpdate=!0}asteroids(e,t,n,r){let{layout:i,calm:a,hint:o,onMove:s}=t,c=this.events.findLast(({hit:e})=>!e),l=c?n-c.at:9;for(let[u,d]of this.bodies){let{rock:f,path:p,mesh:m,material:h,reticle:g}=d;if(n>=d.dies){this.blasts.start(d.at,de*.8,Y.rock,n,!0),t.onBlast(.4),this.shake=Math.max(this.shake,.55),this.remove(d),this.bodies.delete(u);continue}d.dies===1/0&&(d.at=a?st(p,i):ce(p,n,i));let _=d.dies<1/0||e?.chain.includes(u)===!0;_&&d.since===0&&(d.since=n),_||(d.since=0),d.chosen+=(+!!_-d.chosen)*Q(.06,r);let v=c?.shot.rocks.some(e=>e.id===u)?Z(1-l/oe):0,y=a?0:v*.007*Math.sin(n*55),{x:b,y:x,z:S}=d.at;m.position.set(b+y,x,S);let C=o===u?a?1:.5-.5*Math.cos(n*3.5):0;m.scale.setScalar(de*.49*p.size*(1+.05*d.chosen+.12*C)),m.quaternion.setFromAxisAngle(new D(...p.axis),p.phase[0]+(a?0:n*p.spin)),$(h,`uChosen`,d.chosen),$(h,`uWrong`,v),$(h,`uHint`,C),$(h,`uTime`,a?0:n);let w=a?1:Z((n-d.since)/.2);if(g.visible=d.chosen>.02||v>.02,g.position.set(b+y,x,S),g.scale.setScalar(de*.62*(1.7-.7*(1-(1-w)**3))),$(g.material,`uLight`,Math.max(d.chosen,v)),$(g.material,`uTime`,a?0:n),g.material.uniforms.uTint?.value.copy(v>0?Y.wrong:Y.gold),d.dies<1/0)continue;let T=re(d.at,i.height);s(f.id,T.x*this.unit,-T.y*this.unit,n<p.born?0:T.size)}}fly(e,t,n,r){let{layout:i,calm:a,game:o}=t,s=e?ie(e):[],c=s.flatMap(({id:e})=>this.bodies.get(e)?.at??[]),{gun:l}=i.blaster,u=i.height>i.width,d=e?{...l,size:ao}:{x:0,y:u?-.09:-.135,size:ao*(u?1.45:1.3)},f=this.craft.userData.placed&&!a?Q(.28,r):1;this.craft.userData.placed=!0;let{position:p,scale:m,rotation:h}=this.craft,g=a?0:.004*Math.sin(n*1.3);this.recoil=Math.max(this.recoil-r/.35,0),p.x+=(d.x-p.x)*f,p.y+=(d.y+g-.02*this.recoil**2-p.y)*f,p.z=.02,m.setScalar(m.x===1&&f===1?d.size:m.x+(d.size-m.x)*f);let _=c.at(-1);this.lean+=((a?0:_?.x??0)-this.lean)*Q(.18,r);let v=a?0:n;h.set(-.12+.05*Math.sin(v*.9),this.lean*.6+.05*Math.sin(v*.6),-this.lean*.22);let y=this.events.at(-1),b=y?n-y.at:9,x=this.events.findLast(({hit:e})=>!e),S=x?Z(1-(n-x.at)/oe):0,C=0;if(e){let{op:t}=e.problem;if(y&&b<(y.hit?.62:.6)&&s.length===0)C=le(t,y.shot.total,y.shot.goal);else if(s.length>0){let n=ae(t,s.map(({n:e})=>e));C=le(t,n,et(e))}}this.share+=(C-this.share)*Q(.07,r),$(this.ship.ring,`uShare`,Z(this.share)),$(this.ship.ring,`uHot`,S),$(this.ship.flame,`uTime`,v),$(this.ship.flame,`uPower`,.62+.38*Z(this.share)),this.ship.trim.color.set(it[o.pilot??`hayes`].color).multiplyScalar(2);let w={x:p.x,y:p.y+.5*m.x,z:0};if(c.length>0)this.beams.join([w,...c],Y.arc,1,a?0:n);else if(S>.4&&x){let e=x.shot.rocks.flatMap(({id:e})=>this.bodies.get(e)?.at??[]);this.beams.join([w,...e],Y.wrong,(S-.4)*1.6,a?0:n)}else this.beams.join([],Y.arc,0,n)}mouseSpot({game:e,layout:t,calm:n},r){let{x:i,y:a}=t.blaster.mice,o=Math.sin(this.step%8*(Math.PI/4)),s=n?0:.016*o;return co(e)?{x:i+2*s,y:a-.052}:{x:i+(r-((e.puzzle?.problem.goals.length??1)-1)/2)*.155+s,y:a}}saucers(e,t,n){let{game:r,layout:i,calm:a}=t,o=e!==null&&co(r),s=this.events.findLast(({hit:e})=>e),c=s!==void 0&&n-s.at<.62,l=(e?.done??0)-+!!c,u=e?.problem.goals.length??4;if(s&&!s.struck&&!c){s.struck=!0;let e=s.nth===u-1,r=o?e?.24:.08:.085,i={...s.target,z:o?.05:-.05};this.blasts.start(i,r,Y.mouse,n,!1),t.onBlast(o&&e?1:.65),this.shake=o&&e?1:.7}let d=a?0:n,f=a?1:.12;for(let[r,{group:c,head:p,beam:m,cheese:h}]of this.mice.entries()){c.visible=e?!o&&r>=l&&r<u:r<3;let g=s&&!o&&r===s.nth?(n-s.at-N)/.9:-1,_=e!==null&&g>0&&g<1&&!a;if(h.visible=m.visible=!_,_&&s){let{x:e,y:t}=s.target;c.visible=!0,c.position.set(e+.12*g,t+.5*g**2,-.6*g),c.rotation.set(.24,g*9,.5*Math.sin(g*14)),c.scale.setScalar(oo*(1-.4*g));continue}if(!c.visible)continue;let v=this.mouseSpot(t,r),y=oo;if(e){let t=c.userData.wave!==e.problem;c.userData.wave=e.problem,t&&c.position.set(v.x,i.height/2+.2+.1*r,0),c.position.x+=(v.x-c.position.x)*f,c.position.y+=(v.y-c.position.y)*f*.6,c.position.z=0}else{let e=i.width+.7;v={x:a?(r-1)*.42:(d*.085+r*.27)%e-e/2,y:(i.height>i.width?-.34:.11)+.03*Math.sin(d*.8+r*2)},y=oo*1.05,c.position.set(v.x,v.y,-.35)}c.scale.setScalar(y),c.rotation.set(.24,.12*Math.sin(d*1.1+r),.09*Math.sin(d*1.7+r*1.9)),p.rotation.y=.55*Math.sin(d*.9+r*2.3),$(m.material,`uTime`,d)}let{group:p,head:m,lights:h}=this.big;p.visible=o&&l<u;let g=s&&o&&s.nth===u-1?(n-s.at-N)/1.6:-1;if(g>0&&g<1&&!a){p.visible=!0,p.position.y+=4e-4+g**2*.02,p.rotation.set(.24,g*12,.35*Math.sin(g*20));return}if(!p.visible||!e)return;let _=this.mouseSpot(t,0),v=p.userData.wave!==e.problem;p.userData.wave=e.problem,v&&p.position.set(_.x,i.height/2+.35,0);let y=s&&!c?Z(1-(n-s.at-N)/.5):0;p.position.x+=(_.x-p.position.x)*f,p.position.y+=(_.y-p.position.y)*f*.4,p.scale.setScalar(so);let b=a?0:y*.22*Math.sin(n*34);p.rotation.set(.24,.1*Math.sin(d*.8),.05*Math.sin(d*1.2)+b),m.rotation.y=.4*Math.sin(d*.7);for(let[e,t]of h.entries())t.material.color.set(`#ffcf3a`).multiplyScalar(e>=l?2.4:.06)}cheese({layout:e,calm:t},n){let r=this.events.filter(({hit:e})=>e);for(let[i,a]of this.falling.entries()){let o=r.at(-1-i),s=o?(n-o.at-N)/(nt-N):-1;if(a.visible=s>0&&s<1&&!t,!o||!a.visible)continue;let c=uo(e,o.nth),{x:l,y:u}=o.target;a.position.set(l+(c.x-l)*s,u+(c.y-u)*s**2+.1*s*(1-s),.1),a.scale.setScalar(.062-.018*s),a.rotation.set(s*5,s*7,s*3)}}},uo=({blaster:e},t,n=4)=>({x:e.points.x+(t-(n-1)/2)*.057,y:e.points.y-.036});export{lo as Picture};