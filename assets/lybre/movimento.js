(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  if (reduced.matches) return;
  if ('IntersectionObserver' in window) {
    const seen = new IntersectionObserver((entries, obs) => {
      for (const entry of entries) if (entry.isIntersecting) {
        entry.target.classList.add('lybre-in');
        obs.unobserve(entry.target);
      }
    }, {threshold:0.12});
    document.querySelectorAll('.work-toolbar, .about-teaser-top, .gallery-panel-copy, .cta-panel').forEach(el => seen.observe(el));
  }
  const hero = document.querySelector('.lybre-home .hero');
  if (!hero || !matchMedia('(pointer: fine) and (min-width: 801px)').matches) return;
  let px=0, py=0, frame=0, cx=0, cy=0;
  const schedule = () => { if (!frame) frame=requestAnimationFrame(draw); };
  function draw(){
    frame=0;
    if (reduced.matches) return;
    cx+=(px-cx)*.14; cy+=(py-cy)*.14;
    const scroll=Math.max(0, Math.min(14,scrollY*.042));
    hero.style.setProperty('--lx',cx.toFixed(2)+'px');
    hero.style.setProperty('--ly',cy.toFixed(2)+'px');
    hero.style.setProperty('--ls',scroll+'px');
    if(Math.abs(px-cx)+Math.abs(py-cy)>.05) schedule();
  }
  hero.addEventListener('pointermove',e=>{
    const r=hero.getBoundingClientRect();
    px=((e.clientX-r.left)/r.width-.5)*20;
    py=((e.clientY-r.top)/r.height-.5)*16;
    schedule();
  },{passive:true});
  hero.addEventListener('pointerleave',()=>{px=py=0;schedule();});
  addEventListener('scroll',schedule,{passive:true});
})();
