/* 24 · Pelephone 5G · Phase Shift
   A moving caustic folded back through a second refractive surface.
   The brush disturbs the two paths by different amounts. */
NTMotion.register(24,"pelephone-5g",({pass,gl,mix})=>{
  const finish=pass(`
    uniform vec4 stroke[8];
    uniform vec4 drift;
    vec2 carry(vec2 p){
      vec2 d=p-(pen.xy-.5)*vec2(aspect,1.);
      float r=dot(d,d);
      float w=exp(-8.9*r)*pen.z;
      p-=w*(d*.47+vel.xy*.026);
      vec2 q=p-drift.xy;
      float z=exp(-dot(q,q)*6.9);
      p+=rot(z*drift.z)*q-q;
      for(int j=0;j<8;j++){
        vec4 hit=stroke[j];
        if(hit.z<0.||hit.z>2.6)continue;
        vec2 diff=p-hit.xy;
        float dist=length(diff);
        float line=dist-.413*hit.z;
        float front=bell(line*9.4)*exp(-1.98*hit.z);
        p+=diff*(.48*sin(36.*line)-.29)*front*hit.w;
      }
      return p;
    }
    vec3 paint(vec2 uv){
      vec2 p=(uv-.5)*vec2(aspect,1.);
      vec2 q=carry(p);
      float h=t*.241+2.64;
      vec2 f=q;
      f.y+=.146*sin(2.65*q.x+.91*h)+.107*sin(q.x*4.-q.y*3.1-h);
      f.x+=.24*sin(4.53*f.y+.85*h)+.11*cos(2.51*q.x+1.12*h);
      float beam=f.y+.41*f.x-.097*sin(4.*q.x-.47*h);
      float edge=f.x-.55*f.y+.11*cos(2.82*q.y+h);
      vec3 c=mix(deep,mid,.64+.31*sin(2.71*f.x+.71*h));
      c=mix(c,accent,.74*bell((edge-.29)*2.86));
      c=mix(c,tint,.69*bell((beam-.15)*4.34));
      c=mix(c,soft,.48*bell((edge+.46)*3.56));
      c=mix(c,mid,.61*bell((beam+.17)*4.72));
      c=mix(c,deep,.49*bell((edge-.063)*4.13));
      float wide=smoothstep(1.34,3.3,aspect)*hero;
      vec2 origin=vec2(aspect*(-.054-.182*wide+.048*sin(.73*h)),.014-.208*hero+.046*sin(.87*h));
      vec2 u=rot(.62+.29*cos(.55*h)-.226*hero)*(q-origin)/(mix(.724,.93,smoothstep(.37,1.64,aspect))*(1.-.16*hero));
      u.y+=.056*sin(6.53*u.x+1.31*h)+.035*sin(3.81*u.y+.63*h);
      u.x+=.083*sin(6.1*u.y+.96*h)+.26*u.y;
      float fold=u.y+.54*u.x*u.x+.112*cos(3.86*u.x-h*.89);
      float veil=bell(u.x*1.8)*bell(u.y*1.89);
      float lens=fold*fold*(3.8+.55*cos(5.2*u.x-.41*h))+.81*u.x*u.x;
      lens+=.077*sin(5.2*u.x+.69*h)+.038*sin(9.14*fold-.83*h);
      float crest=lens-.195;
      float north=.5+.5*sin(4.3*u.x-6.2*u.y+.83*h);
      float pool=.5+.5*sin(7.1*u.y-4.7*u.x-.52*h);
      float blade=fold-.061+.46*u.x*u.x+.076*sin(5.3*u.x+.56*h);
      float mirror=fold+.14*sin(3.5*u.x+.64*h)-.38*u.x*u.x;
      c=mix(c,deep,.58*veil*bell((crest+.048)*7.3));
      c=mix(c,accent,.78*pool*bell((crest-.077)*7.56));
      c=mix(c,soft,.78*north*bell(crest*13.3));
      c=mix(c,mid,.87*veil*bell((blade+.052)*8.51));
      c=mix(c,tint,.87*veil*bell((blade-.021)*15.));
      c=mix(c,deep,.69*bell((mirror+.062)*9.1)*bell(u.x*1.31));
      c=mix(c,accent,.87*bell((mirror-.009)*14.6)*bell(u.x*1.31));
      float aa=min(.083,length(fwidth(u)));
      float bands=0.;
      for(int j=0;j<15;j++){
        float v=float(j)/14.;
        float line=mix(crest,blade,.57*v)+(.11+.051*cos(3.31*u.x+h))*v;
        float taper=.00106+.011*v*v;
        float curl=.74+.26*sin(6.77*u.y+4.7*v+h);
        bands+=bell(line/(taper+aa*1.1))*curl*(1.-v)*taper/(taper+aa);
      }
      c=mix(c,soft,1.-exp(-bands*(.54+.89*pool)));
      float halo=bell((crest+.007)*27.)*(.29+.67*north);
      float spark=bell(crest/(.0022+aa))*north;
      float path=bell((mirror-.029)/(.003+aa))*bell((u.x-.14)*2.63);
      c=mix(c,tint,.58*halo+.29*bell((mirror-.017)*42.)*bell(u.x*1.81));
      c=mix(c,white,1.-exp(-.91*spark-.68*path-.32*bands-.23*halo));
      // Fine short reflections widen and merge as the lens goes out of focus.
      float line=mirror+.078*sin(3.6*u.x+.77*h)+.046*cos(7.1*u.y+.31*h);
      float v=1.-smoothstep(.024,.181,abs(line));
      float cut=(.2+.8*north)*bell(u.x*2.24);
      float facet=bell(sin(224.*line)*4.91);
      c=mix(c,tint,.46*cut*v*facet*(1.-smoothstep(.001,.0046,fwidth(line))));
      c=mix(c,accent,.34*bell((line+.019)*42.)*cut);
      c=mix(c,white,.82*bell(line/(.0016+aa))*cut);
      return c;
    }
  `);
  const history=new Float32Array(32),taps=[];
  let x=0,y=0,angle=0,spin=0,held=false,force=.58;
  return {
    trace(u,v,down,f,pressure){
      if(down){
        force=pressure??.58;
        if(!held){
          spin+=3.8;
          taps.push({u,v,t:f.t,force});
          if(taps.length>8)taps.shift();
        }
      }
      held=down;
    },
    draw(f){
      const follow=1-Math.exp(-f.dt*12);
      x=mix(x,(f.x-.5)*f.aspect,follow);y=mix(y,f.y-.5,follow);
      spin+=f.dt*((held ? .86+.64*force : 0)-angle)*44;
      spin*=Math.exp(-f.dt*7.47);
      angle+=f.dt*spin;
      history.fill(-1);
      for(let j=0;j<taps.length;j++){
        const p=taps[j];
        history[4*j]=(p.u-.5)*f.aspect;history[4*j+1]=p.v-.5;
        history[4*j+2]=f.t-p.t;history[4*j+3]=.51+.72*p.force;
      }
      finish.use(f);
      gl.uniform4fv(finish.loc("stroke[0]"),history);
      gl.uniform4f(finish.loc("drift"),x,y,angle,0);
      finish.draw();
    }
  };
});
