#include <cstdio>
#include <algorithm>
#include <string>
#include <thread>
#include <fstream>
#include <iostream>
#include <map>
thread_local float LODU,LODV;
struct Prog{void(*vs)();void(*fs)();void(*setU)(const char*,const float*,int);void(*setT)(const sampler2D&);void(*setA)(int,const float*);void(*getV)(float*);void(*putV)(const float*);int NV,UV;};
#define X(i) {P##i::V::vs,P##i::F::fs,P##i::setU,P##i::setT,P##i::setA,P##i::getV,P##i::putV,P##i::NV,P##i::UV},
Prog PR[]={ALL(X)};
struct A{int n,s,o,off,len;};
int main(int c,char**v){std::ifstream f(v[1]);std::ifstream b(v[2],std::ios::binary);std::vector<char>B((std::istreambuf_iterator<char>(b)),{});std::string k;int W,H,J,cols;f>>k>>W>>H>>J>>cols;int nt;f>>k>>nt;std::map<int,sampler2D>TX;
 for(int i=0;i<nt;i++){int id,n,o;f>>id>>n>>o;sampler2D t;t.rep=(id==0||id%2==0);std::vector<float>m(n*n*4);for(int q=0;q<n*n*4;q++)m[q]=(unsigned char)B[o+q]/255.f;t.mip.push_back(m);t.sz.push_back(n);while(n>1){int h=n/2;std::vector<float>d(h*h*4);auto&s=t.mip.back();for(int y=0;y<h;y++)for(int x=0;x<h;x++)for(int z=0;z<4;z++)d[(y*h+x)*4+z]=(s[(2*y*n+2*x)*4+z]+s[(2*y*n+2*x+1)*4+z]+s[((2*y+1)*n+2*x)*4+z]+s[((2*y+1)*n+2*x+1)*4+z])/4;t.mip.push_back(d);n=h;t.sz.push_back(n);}TX[id]=t;}
 int rows=(J+cols-1)/cols;int w2=W/2,h2=H/2;bool AL=getenv("ALPHA");std::vector<unsigned char>al(cols*w2*rows*h2*4,0);std::vector<unsigned char>out(cols*w2*rows*h2*3,255);
 for(int j=0;j<J;j++){int nc;f>>k>>nc;std::vector<float>col(W*H*4,0),dep(W*H,1);
  for(int q=0;q<nc;q++){int pr,mode,n,inst,dm,cull,tx,ixo,ixl;float ch;f>>k>>pr>>mode>>n>>inst>>dm>>cull>>tx>>ch>>ixo>>ixl;A a[7];for(auto&x:a)f>>k>>x.n>>x.s>>x.o>>x.off>>x.len;int nu;f>>k>>nu;Prog&P=PR[pr];
   for(int u=0;u<nu;u++){std::string nm;int l;f>>nm>>l;std::vector<float>val(l);for(auto&z:val)f>>z;P.setU(nm.c_str(),val.data(),l);}
   if(tx>=0)P.setT(TX[tx]);int nv=a[0].len/a[0].s;const uint16_t*ix=(uint16_t*)(B.data()+(ixo<0?0:ixo));std::vector<uint16_t>st={0,1,2,2,1,3};if(mode==5){ix=st.data();n=6;}
   int reps=inst?inst:1;int NV=P.NV;std::vector<std::vector<float>>VO(reps);
   auto vjob=[&](int t0){for(int r=t0;r<reps;r+=4){VO[r].resize(nv*(NV+4));for(int i=0;i<nv;i++){for(int z=0;z<6;z++){float zero[4]={0,0,0,1};P.setA(z,a[z].n?(float*)(B.data()+a[z].off)+i*a[z].s+a[z].o:zero);}float hh=a[6].n?((float*)(B.data()+a[6].off))[r]:ch;P.setA(6,&hh);P.vs();float*o=&VO[r][i*(NV+4)];memcpy(o,&gl_Position,16);P.getV(o+4);}}};
   std::vector<std::thread>th;for(int t=0;t<4;t++)th.emplace_back(vjob,t);for(auto&t:th)t.join();th.clear();
   auto job=[&](int tid){const int T=8;for(int r=0;r<reps;r++)for(int i=0;i<n;i+=3){const float*p[3];float sx[3],sy[3],sz[3],iw[3];bool bad=false;for(int z=0;z<3;z++){p[z]=&VO[r][ix[i+z]*(NV+4)];if(p[z][3]<.1){bad=true;break;}iw[z]=1/p[z][3];sx[z]=(p[z][0]*iw[z]*.5f+.5f)*W;sy[z]=(.5f-p[z][1]*iw[z]*.5f)*H;sz[z]=p[z][2]*iw[z]*.5f+.5f;}if(bad)continue;
     float ar=(sx[1]-sx[0])*(sy[2]-sy[0])-(sx[2]-sx[0])*(sy[1]-sy[0]);if(ar==0)continue;if(cull&&ar>0)continue;float ia=1/ar;
     int x0=std::max(0.f,floorf(std::min({sx[0],sx[1],sx[2]}))),x1=std::min(W-1.f,ceilf(std::max({sx[0],sx[1],sx[2]}))),y0=std::max(0.f,floorf(std::min({sy[0],sy[1],sy[2]}))),y1=std::min(H-1.f,ceilf(std::max({sy[0],sy[1],sy[2]})));
     auto bc=[&](float X,float Y,float*l){l[0]=((sx[1]-X)*(sy[2]-Y)-(sx[2]-X)*(sy[1]-Y))*ia;l[1]=((sx[2]-X)*(sy[0]-Y)-(sx[0]-X)*(sy[2]-Y))*ia;l[2]=1-l[0]-l[1];};
     float vb[40];for(int y=y0;y<=y1;y++){if((y/T)%4!=tid)continue;for(int x=x0;x<=x1;x++){float l[3];bc(x+.5f,y+.5f,l);if(l[0]<0||l[1]<0||l[2]<0)continue;float z=l[0]*sz[0]+l[1]*sz[1]+l[2]*sz[2];float&D=dep[y*W+x];if(z>D)continue;
       auto in=[&](float*l,int from,int cnt,float*o){float w=0;for(int q=0;q<3;q++)w+=l[q]*iw[q];for(int e=0;e<cnt;e++){float s=0;for(int q=0;q<3;q++)s+=l[q]*iw[q]*p[q][4+from+e];o[e]=s/w;}};
       in(l,0,NV,vb);P.putV(vb);LODU=LODV=0;if(P.UV>=0){float m[3],u1[2],u2[2];bc(x+1.5f,y+.5f,m);in(m,P.UV,2,u1);bc(x+.5f,y+1.5f,m);in(m,P.UV,2,u2);LODU=hypotf(u1[0]-vb[P.UV],u1[1]-vb[P.UV+1]);LODV=hypotf(u2[0]-vb[P.UV],u2[1]-vb[P.UV+1]);}
       DISC=false;P.fs();if(DISC)continue;float*C=&col[(y*W+x)*4];float*F=&gl_FragColor.x;float A=F[3];for(int e=0;e<4;e++)C[e]=G::clamp(F[e],0,1)+C[e]*(1-A);if(dm)D=z;}}}};
   for(int t=0;t<4;t++)th.emplace_back(job,t);for(auto&t:th)t.join();}
  int ox=(j%cols)*w2,oy=(j/cols)*h2;for(int y=0;y<h2;y++)for(int x=0;x<w2;x++){float g=(float)y/h2;float bg[3]={.965f-.06f*g,.95f-.075f*g,.99f-.045f*g};float s[4]={0,0,0,0};for(int q=0;q<4;q++)for(int e=0;e<4;e++)s[e]+=col[((2*y+q/2)*W+2*x+q%2)*4+e]/4;for(int e=0;e<3;e++)out[((oy+y)*cols*w2+ox+x)*3+e]=255*G::clamp(s[e]+bg[e]*(1-s[3]),0,1);if(AL){size_t q=((oy+y)*cols*w2+ox+x)*4;for(int e=0;e<3;e++)al[q+e]=255*G::clamp(s[3]>0?s[e]/s[3]:0,0,1);al[q+3]=255*G::clamp(s[3],0,1);}}}
 if(AL){FILE*z=fopen("/tmp/out.rgba","wb");fwrite(al.data(),1,al.size(),z);fclose(z);}FILE*o=fopen(v[3],"wb");fprintf(o,"P6 %d %d 255\n",cols*w2,rows*h2);fwrite(out.data(),1,out.size(),o);fclose(o);}
