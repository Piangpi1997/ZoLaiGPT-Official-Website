#pragma once
#include <cmath>
#include <cstdint>
#include <cstring>
#include <vector>
struct vec2{float x,y;vec2():x(0),y(0){}vec2(float a,float b):x(a),y(b){}explicit vec2(float a):x(a),y(a){}};
struct vec3{float x,y,z;vec3():x(0),y(0),z(0){}vec3(float a,float b,float c):x(a),y(b),z(c){}explicit vec3(float a):x(a),y(a),z(a){}vec2 xy()const{return{x,y};}};
struct vec4{union{struct{float x,y,z,w;};struct{float r,g,b,a;};};vec4():x(0),y(0),z(0),w(0){}vec4(float a,float b,float c,float d):x(a),y(b),z(c),w(d){}vec4(vec3 v,float d):x(v.x),y(v.y),z(v.z),w(d){}vec3 xyz()const{return{x,y,z};}vec2 xy()const{return{x,y};}vec2 zw()const{return{z,w};}};
#define OP(o) \
inline vec2 operator o(vec2 a,vec2 b){return{a.x o b.x,a.y o b.y};}inline vec2 operator o(vec2 a,float b){return{a.x o b,a.y o b};}inline vec2 operator o(float a,vec2 b){return{a o b.x,a o b.y};}\
inline vec3 operator o(vec3 a,vec3 b){return{a.x o b.x,a.y o b.y,a.z o b.z};}inline vec3 operator o(vec3 a,float b){return{a.x o b,a.y o b,a.z o b};}inline vec3 operator o(float a,vec3 b){return{a o b.x,a o b.y,a o b.z};}\
inline vec4 operator o(vec4 a,float b){return{a.x o b,a.y o b,a.z o b,a.w o b};}inline vec4 operator o(vec4 a,vec4 b){return{a.x o b.x,a.y o b.y,a.z o b.z,a.w o b.w};}
OP(+)OP(-)OP(*)OP(/)
inline vec3 operator-(vec3 a){return{-a.x,-a.y,-a.z};}
#define AS(o) inline vec3&operator o##=(vec3&a,vec3 b){a=a o b;return a;}inline vec3&operator o##=(vec3&a,float b){a=a o b;return a;}
AS(+)AS(-)AS(*)AS(/)
struct mat4{float m[16];};struct mat3{float m[9];mat3(){}explicit mat3(const mat4&a){for(int c=0;c<3;c++)for(int r=0;r<3;r++)m[c*3+r]=a.m[c*4+r];}};
inline vec4 operator*(const mat4&m,vec4 v){const float*a=m.m;return{a[0]*v.x+a[4]*v.y+a[8]*v.z+a[12]*v.w,a[1]*v.x+a[5]*v.y+a[9]*v.z+a[13]*v.w,a[2]*v.x+a[6]*v.y+a[10]*v.z+a[14]*v.w,a[3]*v.x+a[7]*v.y+a[11]*v.z+a[15]*v.w};}
inline mat4 operator*(const mat4&a,const mat4&b){mat4 o;for(int c=0;c<4;c++)for(int r=0;r<4;r++){o.m[c*4+r]=0;for(int k=0;k<4;k++)o.m[c*4+r]+=a.m[k*4+r]*b.m[c*4+k];}return o;}
inline vec3 operator*(const mat3&m,vec3 v){const float*a=m.m;return{a[0]*v.x+a[3]*v.y+a[6]*v.z,a[1]*v.x+a[4]*v.y+a[7]*v.z,a[2]*v.x+a[5]*v.y+a[8]*v.z};}
namespace G{
#define F1(n,e) inline float n(float x){return e;}inline vec3 n(vec3 v){return{n(v.x),n(v.y),n(v.z)};}
inline float floor(float x){return floorf(x);}inline vec2 floor(vec2 v){return{floorf(v.x),floorf(v.y)};}
F1(sin,sinf(x))F1(cos,cosf(x))F1(abs,fabsf(x))F1(sqrt,sqrtf(x))F1(exp,expf(x))F1(acos,acosf(x))F1(fract,x-floorf(x))
inline float atan(float y,float x){return atan2f(y,x);}
inline float pow(float a,float b){return powf(a<0?0:a,b);}inline vec3 pow(vec3 a,vec3 b){return{pow(a.x,b.x),pow(a.y,b.y),pow(a.z,b.z)};}
inline float min(float a,float b){return a<b?a:b;}inline float max(float a,float b){return a>b?a:b;}
inline float clamp(float x,float a,float b){return x<a?a:x>b?b:x;}inline vec3 clamp(vec3 v,float a,float b){return{clamp(v.x,a,b),clamp(v.y,a,b),clamp(v.z,a,b)};}
inline float mix(float a,float b,float t){return a+(b-a)*t;}inline vec3 mix(vec3 a,vec3 b,float t){return a+(b-a)*t;}
inline float step(float e,float x){return x<e?0.f:1.f;}
inline float smoothstep(float a,float b,float x){float t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);}
inline float dot(vec3 a,vec3 b){return a.x*b.x+a.y*b.y+a.z*b.z;}inline float dot(vec2 a,vec2 b){return a.x*b.x+a.y*b.y;}
inline float length(vec3 a){return sqrtf(dot(a,a));}inline float length(vec2 a){return sqrtf(dot(a,a));}
inline vec3 normalize(vec3 a){float l=length(a);return l>0?a/l:a;}inline vec3 cross(vec3 a,vec3 b){return{a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x};}
inline vec3 reflect(vec3 i,vec3 n){return i-n*(2*dot(n,i));}
}
struct sampler2D{std::vector<std::vector<float>> mip;std::vector<int> sz;bool rep=true;};
extern thread_local float LODU,LODV;// screen footprint in uv
inline vec4 tap(const sampler2D&t,int l,float u,float v){int n=t.sz[l];const float*d=t.mip[l].data();float x=u*n-.5f,y=v*n-.5f;int X=(int)floorf(x),Y=(int)floorf(y);float fx=x-X,fy=y-Y;auto w=[&](int i){return t.rep?((i%n)+n)%n:(i<0?0:i>=n?n-1:i);};int x0=w(X),x1=w(X+1),y0=w(Y),y1=w(Y+1);vec4 o;float*O=&o.x;for(int k=0;k<4;k++)O[k]=(d[(y0*n+x0)*4+k]*(1-fx)+d[(y0*n+x1)*4+k]*fx)*(1-fy)+(d[(y1*n+x0)*4+k]*(1-fx)+d[(y1*n+x1)*4+k]*fx)*fy;return o;}
inline vec4 texture2D(const sampler2D&t,vec2 uv,float sc=1){if(t.mip.empty())return{1,1,1,1};float rho=G::max(LODU,LODV)*t.sz[0]*sc;float l=rho>1?log2f(rho):0;int m=(int)t.mip.size()-1;if(l>=m)return tap(t,m,uv.x,uv.y);int a=(int)l;float f=l-a;vec4 p=tap(t,a,uv.x,uv.y);if(f<=0)return p;return p*(1-f)+tap(t,a+1,uv.x,uv.y)*f;}
