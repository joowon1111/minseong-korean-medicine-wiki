from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from threading import Thread
from pathlib import Path

if __name__ == '__main__':
    root=Path(__file__).resolve().parents[1]/'docs/assets/acupoint-3d'
    http=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(root)))
    Thread(target=http.serve_forever,daemon=True).start()

    from playwright.sync_api import sync_playwright
    with sync_playwright() as pw:
     browser=pw.chromium.launch(channel='chrome',args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
     for w,h in [(1280,800),(390,844)]:
      p=browser.new_page(viewport=dict(width=w,height=h),has_touch=w<500,is_mobile=w<500,reduced_motion='reduce')
      errors=[]
      p.on('pageerror',lambda e:errors.append(str(e)))
      p.on('console',lambda m:errors.append(m.text[:500]) if 'Shader Error' in m.text or 'VALIDATE_STATUS' in m.text else None)
      p.goto(f'http://127.0.0.1:{http.server_port}/')
      p.wait_for_function('window.__acu?.study')
      p.click('[data-mode=study]')
      result=p.evaluate('''async() => {
       const click=s=>document.querySelector(s).click(),get=s=>document.querySelector(s),root=__acu.scene.getObjectByName('motion-anatomy');
       click('#an-on');click('[data-topic="1"]');
       const step=x=>{get('#motion-seek').value=x;get('#motion-seek').dispatchEvent(new Event('input'))};
       const out=[];
       const nerve=__acu.scene.getObjectByName('clinical-nerve');
       click('#clinical summary');
       function selectLayer(key,value){
         const select=get('#cl-'+key);
         select.value=value;
         select.dispatchEvent(new Event('change',{bubbles:true}));
       }
       for(const region of ['shoulder','neck','lowback','hip','knee']){
        click('[data-area="'+region+'"]');
        for(const el of document.querySelectorAll('[data-entry]')){
          el.click();const m=root.getObjectByName(el.textContent.trim());
          if(!m)throw Error(el.textContent);
          const read=()=>m.geometry.attributes.position.array.slice();
          step(0);const rest=read();step(100);const posed=read();step(0);
          if(!posed.every(Number.isFinite)||!read().every((v,i)=>v===rest[i])||!rest.some((v,i)=>Math.abs(v-posed[i])>.01))throw Error(m.name);
          if(!m.visible||!root.visible)throw Error('Hidden '+m.name);
          const [axis,origin,end,arrow]=['rotation-axis','origin','insertion','pull-direction'].map(n=>root.getObjectByName(n));
          if(![axis,origin,end,arrow].every(o=>o.visible&&o.position.toArray().every(Number.isFinite)))throw Error('Markers '+m.name);
          if(origin.position.distanceTo(end.position)<.1||arrow.position.distanceTo(end.position)>.001)throw Error('Attachment '+m.name);
          out.push(m.name);
        }
        for(const key of ['nerve','root','pain']){
          const field=get('#cl-'+key);
          if(field.options.length<2)throw Error(region+key);
          for(let i=1;i<field.options.length;i++){
            selectLayer(key,field.options[i].value);
            if(get('#cl-'+key+'-note').hidden)throw Error(key);
            if(key==='pain'){
              click('#cl-match');
              if(get('[data-entry][aria-pressed=true]').textContent!==field.selectedOptions[0].textContent)throw Error('muscle mismatch');
            }
            step(50);await new Promise(r=>requestAnimationFrame(r));
          }
        }
        if(!nerve.visible||document.documentElement.scrollWidth>innerWidth)throw Error('clinical '+region);
        click('#cl-clear');
        if(nerve.visible||!get('#cl-match').hidden)throw Error('reset');
        if(region!=='shoulder'&&region!=='knee'){
          const depth=get('#an-depth');
          for(const value of ['surface','deep','bone','all']){
            depth.value=value;depth.dispatchEvent(new Event('input',{bubbles:true}));
            const active=root.children.find(o=>o.visible&&o.children.some(c=>c.name===out.at(-1)));
            const names=Array.from(document.querySelectorAll('[data-entry]'),e=>e.textContent.trim());
            const visible=active.children.filter(o=>o.visible&&names.includes(o.name));
            if(value==='bone'?visible.length:value==='all'?visible.length!==6:!visible.length||visible.length===6)throw Error(region+value);
            step(55);
            await new Promise(resolve=>requestAnimationFrame(resolve));
          }
          click('[data-topic="0"]');
          for(const pt of document.querySelectorAll('[data-entry]')){
            pt.click();step(70);if(!root.visible||root.getObjectByName('origin').visible)throw Error(pt.textContent);
          }
          click('[data-topic="1"]');
        }
       }
       click('[data-entry="6"]');step(60);
       selectLayer('nerve',0);selectLayer('root',0);selectLayer('pain',0);get('#an-depth').value='deep';get('#an-depth').dispatchEvent(new Event('input',{bubbles:true}));
       return [out,root.visible,document.documentElement.scrollWidth];
      }''')
      print(w,result)
      assert len(result[0])==35 and result[1] and result[2]<=w
      p.evaluate('scrollTo(0,0)')
      p.wait_for_timeout(650)
      stats=p.evaluate('''async()=>{
        const canvas=document.querySelector('#gl'), ctx=document.createElement('canvas').getContext('2d');
        const times=[];
        for(let i=0;i<10;i++){
          const seek=document.querySelector('#motion-seek');
          seek.value=i*10;
          seek.dispatchEvent(new Event('input'));
          await new Promise(resolve=>requestAnimationFrame(resolve));
          times.push(performance.now());
        }
        ctx.drawImage(canvas,0,0,300,150);
        const pixels=ctx.getImageData(0,0,300,150).data;
        let filled=0;
        for(let i=3;i<pixels.length;i+=4)if(pixels[i]>100)filled++;
        return {filled,ms:(times[9]-times[0])/9};
      }''')
      print('WebGL sample',w,stats)
      assert stats['filled']>5
      assert p.locator('#gl').is_visible()
      assert p.evaluate('''()=>{const g=document.querySelector('#gl');return !!(g.getContext('webgl2')||g.getContext('webgl'))}''')
      p.locator('#cl-nerve').select_option('1')
      p.locator('#cl-clear').click()
      assert p.locator('#cl-clear').is_disabled()
      for selector in ['#an-axis','#an-force','#an-ends']:
       p.locator(selector).click()
      p.locator('#an-depth').select_option('bone')
      p.locator('#an-alpha').press('Home')
      assert p.locator('#anatomy output').inner_text()=='0%'
      final=p.evaluate('''()=>{const c=s=>document.querySelector(s).click();c('[data-area=shoulder]');c('[data-entry="1"]');c('[data-topic="0"]');c('[data-topic="2"]');c('[data-mode=acu]');return [__acu.scene.getObjectByName('motion-anatomy').visible,__acu.bodyMeshes[0].material.opacity]}''')
      assert final==[False,1] and not errors, errors
      p.close()
