(() => {
  "use strict";

  const get = id => document.getElementById(id);
  const all = selector => [...document.querySelectorAll(selector)];
  const on = (id, action) => get(id).addEventListener("click", action);
  const choose = (key, value) => all(`[data-${key}]`).forEach(el => {
    el.setAttribute("aria-pressed", String(el.getAttribute(`data-${key}`) === value));
  });
  const select = (key, handle) => all(`[data-${key}]`).forEach(el => {
    el.addEventListener("click", () => handle(el.getAttribute(`data-${key}`)));
  });
  const say = (id, message) => { get(id).textContent = message; };
  const svgNS = "http://www.w3.org/2000/svg";
  const ink = "#0b1817", mint = "#a7e3d3", paper = "#f1f5ee", muted = "#a5bbb4", grid = "#35524a";
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");

  function svg(container, tag, attrs, content) {
    const node = document.createElementNS(svgNS, tag);
    Object.entries(attrs).forEach(([key, value]) => node.setAttribute(key, value));
    if (content !== undefined) node.textContent = content;
    container.append(node);
    return node;
  }

  function cross(stage, x, y, color = mint, radius = 8) {
    svg(stage, "path", {d:`M${x-radius},${y}h${radius*2}M${x},${y-radius}v${radius*2}`,stroke:color,"stroke-width":2,"vector-effect":"non-scaling-stroke"});
  }

  // The transition changes scroll position while the waterline covers the screen.
  let diving = false;
  document.querySelector("[data-dive]").addEventListener("click", event => {
    if (reduce.matches || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (diving) return;
    diving = true;
    document.body.classList.add("diving");
    setTimeout(() => {
      const work = get("work");
      history.pushState(null, "", "#work");
      work.scrollIntoView({behavior:"instant"});
      work.focus({preventScroll:true});
    }, 423);
    setTimeout(() => {
      document.body.classList.remove("diving");
      diving = false;
    }, 880);
  });

  // The iris leads the gaze; the eye housing and orbits turn less to suggest depth.
  const hero = document.querySelector(".hero");
  const optic = document.querySelector(".optic");
  const canvas = get("optic-dust");
  const paint = canvas.getContext("2d");
  {
    let width = 0, height = 0, frame = 0, visible = true, blinkTimer = 0, lastBlink = -Infinity;
    const aim = {x:0,y:0}, drift = {x:0,y:0};
    const clamp = n => Math.min(1,Math.max(-1,n));
    const track = (event,bounds) => {
      aim.x = clamp((event.clientX - bounds.left - bounds.width/2) / (bounds.width*.55));
      aim.y = clamp((event.clientY - bounds.top - bounds.height/2) / (bounds.height*.47));
    };
    const stopBlink = () => {
      clearTimeout(blinkTimer);
      optic.classList.remove("is-blinking");
    };
    const blink = () => {
      const now = performance.now();
      if (now-lastBlink < 3500 || reduce.matches || !visible) return;
      lastBlink = now;
      optic.classList.add("is-blinking");
      blinkTimer = setTimeout(stopBlink,135);
    };
    const particles = Array.from({length:65}, (_, i) => ({
      x:Math.random(), y:Math.random(), depth:.16 + Math.random()*.84,
      phase:Math.random()*Math.PI*2, radius:i%9===0 ? 1.55 : .45 + Math.random()*.9
    }));
    const draw = time => {
      const t = time / 1000;
      for (const axis of ["x","y"]) {
        const difference = aim[axis]-drift[axis];
        drift[axis] += Math.abs(difference) < .001 ? difference : difference*.115;
      }
      const {x,y} = drift;
      const position = {
        "--drift-x":x*12+"px", "--drift-y":y*10+"px",
        "--eye-rx":-y*9+"deg", "--eye-ry":x*10+"deg",
        "--gaze-x":x*width*.091+"px", "--gaze-y":y*width*.047+"px",
        "--glint-x":-x*width*.009+"px", "--glint-y":-y*width*.006+"px"
      };
      for (const [key,value] of Object.entries(position)) {
        if (optic.style.getPropertyValue(key) !== value) optic.style.setProperty(key,value);
      }
      if (!paint) return;
      paint.clearRect(0,0,width,height);
      particles.forEach(p => {
        const x = p.x * width + drift.x * 26*p.depth + Math.sin(t*.45+p.phase)*9*p.depth;
        const y = p.y * height + drift.y * 23*p.depth + Math.cos(t*.38+p.phase)*12*p.depth;
        const light = (.40 + .22*Math.sin(t*1.19+p.phase)) * p.depth;
        paint.fillStyle = `rgba(183,243,226,${light})`;
        paint.beginPath();
        paint.arc(x,y,p.radius,0,2*Math.PI);
        paint.fill();
        if (p.radius > 1.45 && light > .42) {
          paint.fillRect(x-.35,y-3.5,.7,7);
          paint.fillRect(x-3.5,y-.35,7,.7);
        }
      });
    };
    const animate = time => {
      frame = 0;
      if (reduce.matches || !visible || document.hidden) return;
      draw(time);
      frame = requestAnimationFrame(animate);
    };
    const wake = () => {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      if (!reduce.matches && visible && !document.hidden) frame = requestAnimationFrame(animate);
      else {
        stopBlink();
        if (reduce.matches) { drift.x = drift.y = aim.x = aim.y = 0; draw(0); }
      }
    };
    const resize = () => {
      const size = optic.getBoundingClientRect();
      const ratio = Math.min(devicePixelRatio || 1, 2);
      width = size.width; height = size.height;
      if (paint) {
        canvas.width = Math.round(width*ratio); canvas.height = Math.round(height*ratio);
        paint.setTransform(ratio,0,0,ratio,0,0);
      }
      draw(0);
    };
    if ("ResizeObserver" in window) new ResizeObserver(resize).observe(optic);
    else addEventListener("resize",resize,{passive:true});
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(([entry]) => {visible = entry.isIntersecting; wake();}).observe(optic);
    }
    hero.addEventListener("pointermove", event => {
      if (event.pointerType === "touch" || reduce.matches) return;
      track(event,optic.getBoundingClientRect());
      blink();
    }, {passive:true});
    hero.addEventListener("pointerdown", event => {
      if (event.pointerType !== "touch" || reduce.matches) return;
      const bounds = optic.getBoundingClientRect();
      if (event.clientY < bounds.top || event.clientY > bounds.bottom) return;
      track(event,bounds);
      blink();
    }, {passive:true});
    hero.addEventListener("pointerleave", () => {aim.x = aim.y = 0;});
    document.addEventListener("visibilitychange", wake);
    reduce.addEventListener("change", wake);
    resize();
    wake();
  }

  const railLinks = all(".case-rail a");
  const currentRail = () => railLinks.forEach(link => {
    if (location.hash === link.hash) link.setAttribute("aria-current", "location");
    else link.removeAttribute("aria-current");
  });
  addEventListener("hashchange", currentRail);
  currentRail();

  // A decorative, bounded pointer trail. Study displays stay still and clear.
  const finePointer = matchMedia("(hover: hover) and (pointer: fine)");
  const sparkField = document.createElement("div");
  sparkField.className = "pointer-stars";
  sparkField.setAttribute("aria-hidden","true");
  document.body.append(sparkField);
  let lastStar = 0, starPoint = null;
  document.addEventListener("pointermove",event => {
    if (!finePointer.matches || reduce.matches || event.pointerType !== "mouse" || event.target.closest(".diagram") || sparkField.childElementCount >= 16) return;
    const now = performance.now();
    const {clientX:x,clientY:y} = event;
    if (now-lastStar < 32 || (starPoint && Math.hypot(x-starPoint.x,y-starPoint.y) < 10)) return;
    lastStar = now; starPoint = {x,y};
    const star = document.createElement("i");
    star.style.left = x+"px"; star.style.top = y+"px";
    star.style.setProperty("--star-size",6+Math.random()*7+"px");
    star.style.setProperty("--star-x",(Math.random()-.5)*25+"px");
    star.style.setProperty("--star-y",(-14-Math.random()*24)+"px");
    sparkField.append(star);
    star.addEventListener("animationend",() => star.remove(),{once:true});
    star.addEventListener("animationcancel",() => star.remove(),{once:true});
  },{passive:true});
  function resetDepth(figure) {
    figure.style.removeProperty("--figure-rx");
    figure.style.removeProperty("--figure-ry");
  }
  all("[data-depth]").forEach(figure => {
    figure.addEventListener("pointermove",event => {
      if (reduce.matches || !finePointer.matches || event.pointerType !== "mouse") return;
      const box = figure.getBoundingClientRect();
      figure.style.setProperty("--figure-rx",(0.5-(event.clientY-box.top)/box.height)*10+"deg");
      figure.style.setProperty("--figure-ry",((event.clientX-box.left)/box.width-0.5)*13+"deg");
    },{passive:true});
    figure.addEventListener("pointerleave",() => resetDepth(figure));
  });
  reduce.addEventListener("change",() => {
    sparkField.replaceChildren();
    all("[data-depth]").forEach(resetDepth);
  });

  const scramble = items => items.map(value => ({value,order:Math.random()})).sort((a,b) => a.order-b.order).map(item => item.value);
  function trialPhase(stage,phase,running) {
    stage.dataset.phase = phase;
    stage.classList.toggle("trial-running",running);
  }

  // Part of the Crowd: a fixed point of gaze, a brief 3 × 3 patch, then a report.
  // 500 ms is the public demo setting, not a claim about the later lab protocol.
  const crowd = {location:"center",task:"member",duration:"500",phase:"ready",angles:[],timer:0};
  const crowdStage = get("crowd-stage"), crowdStart = get("crowd-new"), tiltAnswers = all("[data-tilt]");
  const crowdQuestion = () => crowd.task === "mean" ? "Was the average tilt to the left or right of vertical?" : "Did the middle line tilt to the left or right of vertical?";
  function showCrowd(phase) {
    crowd.phase = phase;
    trialPhase(crowdStage,phase,phase === "exposure");
    crowdStage.replaceChildren();
    const visible = phase === "exposure" || phase === "review", side = crowd.location === "side";
    if (!visible || side) cross(crowdStage,270,122,"#142c25",8);
    if (visible) crowd.angles.forEach((degrees,i) => {
      const angle = degrees*Math.PI/180;
      const x = (side ? 439 : 270)+(i%3-1)*42, y = 122+(Math.floor(i/3)-1)*42;
      const dx = Math.sin(angle)*18, dy = Math.cos(angle)*18;
      const highlight = phase === "review" && crowd.task === "member" && i === 4;
      svg(crowdStage,"line",{x1:x-dx,y1:y+dy,x2:x+dx,y2:y-dy,stroke:highlight ? "#142c25" : "#fafbf5","stroke-width":highlight ? 6 : 4,"stroke-linecap":"round","data-line":i});
    });
    crowdStage.setAttribute("aria-label",visible ? (side ? "Nine-line patch to the right of fixation." : "Nine-line patch at fixation.") : "Central fixation cross.");
    crowdStart.setAttribute("aria-disabled",String(phase === "exposure" && crowd.duration !== "open"));
    tiltAnswers.forEach(button => {button.disabled = !(phase === "answer" || (phase === "exposure" && crowd.duration === "open"));});
    if (phase === "ready") say("crowd-feedback","Select Show the patch to begin.");
    if (phase === "exposure") say("crowd-feedback",crowd.duration === "open" ? crowdQuestion() : "Keep your gaze at the center of the display.");
    if (phase === "answer") say("crowd-feedback",crowdQuestion());
  }
  function resetCrowd() {
    clearTimeout(crowd.timer);
    showCrowd("ready");
  }
  select("location",value => {choose("location",value); crowd.location=value; resetCrowd();});
  select("crowd-task",value => {choose("crowd-task",value); crowd.task=value; resetCrowd();});
  select("crowd-time",value => {choose("crowd-time",value); crowd.duration=value; resetCrowd();});
  on("crowd-new",event => {
    if (crowdStart.getAttribute("aria-disabled") === "true") return;
    const flankers = scramble([-12,-9,-6,-3,3,6,9,12]);
    const target = (Math.random() < .5 ? -1 : 1)*scramble([5,10,15,20,25])[0];
    crowd.angles = [...flankers.slice(0,4),target,...flankers.slice(4)];
    showCrowd("exposure");
    if (crowd.duration !== "open") crowd.timer = setTimeout(() => {
      showCrowd("answer");
      if (event.detail === 0 && document.activeElement === crowdStart) tiltAnswers[0].focus({preventScroll:true});
    },Number(crowd.duration));
  });
  select("tilt",value => {
    if (crowd.phase !== "answer" && !(crowd.phase === "exposure" && crowd.duration === "open")) return;
    const observed = crowd.task === "mean" ? crowd.angles.reduce((sum,angle) => sum+angle,0)/9 : crowd.angles[4];
    showCrowd("review");
    const direction = observed < 0 ? "left" : "right";
    const result = crowd.task === "mean" ? `The average tilt was to the ${direction} of vertical.` : `The middle line tilted ${direction}.`;
    say("crowd-feedback",`${Number(value) === Math.sign(observed) ? "Correct. " : ""}${result}`);
    crowdStart.focus({preventScroll:true});
  });
  resetCrowd();

  // Repress: exactly one shape family; only the chosen cue screen identifies the target.
  const repress = {cue:"pre",shape:"circle",phase:"ready",trial:null,timer:0,keyboard:false};
  const flashStage = get("flash-stage"), flashStart = get("flash-start");
  const flashAdvance = get("flash-advance"), untimed = get("flash-unhurried"), matches = all("[data-match]");
  const flashSteps = ["pre","blank-before","set","blank-after","post","probe"];
  const isBlank = phase => phase.startsWith("blank");
  const cueMarked = phase => phase === repress.cue;
  function drawFlash(phase) {
    flashStage.replaceChildren();
    const trial = repress.trial, isBar = repress.shape === "bar", noun = isBar ? "bar" : "circle";
    const shape = (x,y,value,probe) => {
      const fill = probe ? "#153e35" : "#4b625a";
      if (isBar) svg(flashStage,"rect",{x:x-14,y:y+29-value,width:28,height:value,fill,"data-stimulus":"bar"});
      else svg(flashStage,"circle",{cx:x,cy:y,r:value/2,fill,"data-stimulus":"circle"});
    };
    if (["set","pre","post"].includes(phase)) {
      const seen = phase === "set", marked = cueMarked(phase);
      trial.values.forEach((value,i) => {
        const x = 160+(i%3)*110, y = 44+Math.floor(i/3)*102;
        if (seen) shape(x,y,value,false);
        const active = marked && i === trial.target;
        if (active) svg(flashStage,"rect",{x:x-15,y:y-10,width:30,height:31,rx:4,fill:"#294e43","data-marked-item":i+1});
        svg(flashStage,"text",{x,y:seen ? y+49 : y+13,fill:active ? "#fafbf4" : "#384b43","text-anchor":"middle","font-size":21,"font-weight":active ? 700 : 500},String(i+1));
      });
      flashStage.setAttribute("aria-label",seen ? `Nine labeled ${noun}s.` : marked ? `Item ${trial.target+1} is highlighted.` : "Neutral cue. No item highlighted.");
    } else if (phase === "probe" || phase === "feedback") {
      shape(270,143,trial.probe,true);
      flashStage.setAttribute("aria-label",`Test ${noun}.`);
    } else if (isBlank(phase)) flashStage.setAttribute("aria-label","Brief blank screen.");
    else {
      cross(flashStage,270,155,"#263732",9);
      flashStage.setAttribute("aria-label","Fixation cross.");
    }
  }
  function showFlash(phase) {
    repress.phase = phase;
    const running = flashSteps.includes(phase) && phase !== "probe";
    trialPhase(flashStage,phase,running);
    flashStart.setAttribute("aria-disabled",String(running));
    untimed.disabled = running || phase === "probe";
    flashAdvance.hidden = !(untimed.checked && running);
    matches.forEach(button => {button.disabled = phase !== "probe";});
    const target = repress.trial ? repress.trial.target+1 : null;
    const measure = repress.shape === "bar" ? "height" : "size";
    matches[0].textContent = repress.cue === "none" ? "Present" : `Same ${measure}`;
    matches[1].textContent = repress.cue === "none" ? "Absent" : `Different ${measure}`;
    const descriptions = {
      ready:untimed.checked ? "Start the trial, then select Continue after each display." : "Select a cue condition and start the trial.",
      pre:cueMarked("pre") ? `Note position ${target} in the next display.` : "No position is marked before the display.",
      "blank-before":"The set appears next.",
      set:repress.shape === "bar" ? "Nine bars" : "Nine circles",
      "blank-after":"The second cue screen appears next.",
      post:cueMarked("post") ? `Recall the ${measure} of the item at position ${target}.` : "No position is marked after the display.",
      probe:repress.cue === "none" ? `Did this ${measure} appear anywhere in the set?` : `Is the test item the same ${measure} as item ${target}?`,
      feedback:"Trial complete."
    };
    say("flash-phase",descriptions[phase]);
    drawFlash(phase);
    if (running && !untimed.checked) repress.timer = setTimeout(advanceFlash,isBlank(phase) ? 250 : 500);
    if (phase === "probe" && repress.keyboard && document.activeElement === flashStart) matches[0].focus({preventScroll:true});
  }
  function advanceFlash() {
    const next = flashSteps[flashSteps.indexOf(repress.phase)+1];
    if (next) showFlash(untimed.checked && isBlank(next) ? flashSteps[flashSteps.indexOf(next)+1] : next);
  }
  function resetFlash() {
    clearTimeout(repress.timer);
    repress.trial = null;
    say("flash-start",untimed.checked ? "Start manual trial" : "Start timed trial");
    say("flash-feedback","");
    showFlash("ready");
  }
  select("cue",value => {choose("cue",value); repress.cue=value; resetFlash();});
  select("shape",value => {choose("shape",value); repress.shape=value; resetFlash();});
  untimed.addEventListener("change",resetFlash);
  on("flash-start",event => {
    if (flashStart.getAttribute("aria-disabled") === "true") return;
    repress.keyboard = event.detail === 0;
    const context = Math.random() < .5 ? [20,24,28,32,36,40,44,52] : [36,40,44,52,56,60,64,68];
    const values = scramble(context), target = Math.floor(Math.random()*9);
    values.splice(target,0,46);
    const yes = Math.random() < .5;
    const probe = yes ? (repress.cue === "none" ? scramble(values)[0] : values[target]) :
      (repress.cue === "none" ? scramble([30,42,50,58])[0] : scramble(context)[0]);
    const matched = repress.cue === "none" ? values.includes(probe) : values[target] === probe;
    repress.trial = {values,target,matched,probe};
    say("flash-feedback","");
    showFlash("pre");
    if (untimed.checked) flashAdvance.focus({preventScroll:true});
  });
  on("flash-advance",() => {
    advanceFlash();
    if (repress.phase === "probe") matches[0].focus({preventScroll:true});
  });
  select("match",value => {
    if (repress.phase !== "probe") return;
    const {matched,target,values,probe} = repress.trial, correct = (value === "true") === matched;
    const measure = repress.shape === "bar" ? "height" : "diameter";
    const evidence = repress.cue === "none"
      ? `The test ${measure} ${matched ? "was present" : "was not present"} in the set.`
      : `The test item’s ${measure} ${matched ? "matched" : "differed from"} that of item ${target+1} (${probe} versus ${values[target]} display units).`;
    say("flash-feedback",`${correct ? "Correct. " : ""}${evidence}`);
    showFlash("feedback");
    flashStart.focus({preventScroll:true});
  });
  resetFlash();

  // Ensemble Kits: the reference stays fixed while the test kit can change.
  const kits = {mode:"size",view:"compare",phase:"test",changed:true,answered:false,indices:[0,2,4],strength:2,correct:0,total:0};
  const originalKit = [[15,180],[20,209],[13,157],[22,196],[12,168],[17,217]];
  const kitAnswers = all("[data-kit-answer]");
  function drawKits() {
    const test = originalKit.map(item => [...item]);
    const slots = kits.indices.slice(0,kits.mode === "position" ? 2 : 3);
    if (kits.changed) {
      if (kits.mode === "size") slots.forEach(i => {test[i][0] *= [1.1,1.2,1.32][kits.strength-1];});
      if (kits.mode === "color") slots.forEach(i => {test[i][1] -= [14,27,40][kits.strength-1];});
      if (kits.mode === "position") {
        const [a,b] = slots;
        [test[a],test[b]] = [test[b],test[a]];
      }
    }
    [originalKit,test].forEach((items,board) => {
      const stage = get(board ? "kit-test" : "kit-reference");
      stage.replaceChildren();
      if (kits.view === "memory" && !kits.answered && board !== Number(kits.phase === "test")) {
        const label = board ? "Test set hidden" : "Reference set hidden";
        stage.setAttribute("aria-label",label);
        svg(stage,"text",{x:126,y:85,fill:muted,"text-anchor":"middle","font-size":16},label);
        return;
      }
      stage.setAttribute("aria-label",board ? "Test set of six discs." : "Reference set of six discs.");
      const defs = svg(stage,"defs",{});
      items.forEach(([r,hue],i) => {
        const cx = 52+74*(i%3), cy = 47+66*Math.floor(i/3);
        const id = `kit-disc-${board}-${i}`;
        const gradient = svg(defs,"radialGradient",{id,cx:"34%",cy:"28%",r:"71%"});
        [[0,80],[36,65],[86,47],[100,37]].forEach(([offset,light]) =>
          svg(gradient,"stop",{offset:`${offset}%`,"stop-color":`hsl(${hue} 36% ${light}%)`}));
        if (board && kits.changed && kits.answered && slots.includes(i)) {
          svg(stage,"circle",{cx,cy,r:r+4,fill:"none",stroke:mint,"stroke-dasharray":"2 3",opacity:.85});
        }
        svg(stage,"circle",{cx,cy,r,fill:`url(#${id})`,stroke:"#d3e7df","stroke-opacity":.35,"data-hue":hue,"data-disc":i});
      });
    });
    get("kit-reveal").hidden = kits.view !== "memory" || kits.phase !== "reference";
    kitAnswers.forEach(button => {button.disabled = kits.phase !== "test" || kits.answered;});
  }
  function newKit() {
    kits.changed = Math.random() < .6;
    kits.answered = false;
    kits.indices = scramble([0,1,2,3,4,5]);
    kits.phase = kits.view === "memory" ? "reference" : "test";
    say("kit-feedback",kits.phase === "reference" ? "Study the reference set before revealing the test set." : "Did the test set change?");
    drawKits();
  }
  select("kit",value => {
    choose("kit",value);
    kits.mode = value;
    get("kit-scale").hidden = value === "position";
    newKit();
  });
  select("kit-view",value => {choose("kit-view",value); kits.view=value; newKit();});
  get("kit-strength").addEventListener("input",event => {
    kits.strength = Number(event.target.value);
    const label = ["Subtle","Medium","Strong"][kits.strength-1];
    say("kit-strength-value",label);
    event.target.setAttribute("aria-valuetext",label);
    if (kits.answered || kits.view === "memory") newKit();
    else drawKits();
  });
  on("kit-new",newKit);
  on("kit-reveal",() => {
    kits.phase = "test";
    say("kit-feedback","Compare the test set with the reference you studied.");
    drawKits();
    kitAnswers[0].focus({preventScroll:true});
  });
  select("kit-answer",value => {
    if (kits.answered || kits.phase !== "test") return;
    kits.answered = true;
    const explanation = {
      size:"Three discs increased in size, raising the average size of the set.",
      color:"Three discs changed color.",
      position:"Two discs exchanged positions. The sizes and colors stayed the same."
    };
    const correct = (value === "true") === kits.changed;
    kits.total++;
    if (correct) kits.correct++;
    say("kit-score",`Correct responses: ${kits.correct} / ${kits.total}`);
    say("kit-feedback",`${correct ? "Correct. " : ""}${kits.changed ? explanation[kits.mode] : "The two sets were identical."}`);
    drawKits();
    get("kit-new").focus({preventScroll:true});
  });
  drawKits();
  select("vp",value => {
    choose("vp",value);
    all("[data-vp-panel]").forEach(panel => {panel.hidden = panel.dataset.vpPanel !== value;});
    if (value !== "crowd") resetCrowd();
    if (value !== "repress") resetFlash();
  });

  // Both views use the same invented sample and vertical axis.
  const data = Object.freeze([21,27,32,36,39,41,43,44,45,47,48,48,49,50,50,51,52,52,53,55,56,57,59,61,64,68,73,79]);
  const mean = data.reduce((sum,value) => sum+value,0)/data.length;
  const max = Math.max(...data);
  const graph = {view:"dots",task:"max",revealed:false};
  const chartStage = get("chart-stage"), estimate = get("chart-estimate");
  const sy = value => 281-(value/100)*232;
  const plotCenter = 223;
  // Gaussian density controls horizontal spread only. Every y is an observation.
  const density = value => data.reduce((sum,v) => sum+Math.exp(-.5*((value-v)/6.8)**2),0);
  const extent = Array.from({length:79},(_,i) => i+11);
  const peak = Math.max(...extent.map(density));
  const widthAt = value => 101*density(value)/peak;
  const sinaPoints = [];
  data.forEach((value,i) => {
    const y = sy(value), spread = Math.max(0,widthAt(value)-5);
    const preferred = plotCenter+spread*(2*((i*.61803398875+.5)%1)-1);
    const xChoices = [preferred,plotCenter];
    for (let dx=10;dx<=spread;dx+=10) xChoices.push(plotCenter+dx,plotCenter-dx);
    xChoices.sort((a,b) => Math.abs(a-preferred)-Math.abs(b-preferred));
    const x = xChoices.find(x => sinaPoints.every(p => Math.hypot(p.x-x,p.y-y)>9)) ?? preferred;
    sinaPoints.push({x,y,value});
  });
  function drawChart() {
    chartStage.replaceChildren();
    const isMean = graph.view === "mean";
    chartStage.setAttribute("aria-label",isMean ? `Vertical bar showing a mean of ${mean} minutes. No individual values shown.` : `Vertical Sina plot. Height shows session duration. Practice times in minutes: ${data.join(", ")}.`);
    for (let tick=0;tick<=100;tick+=20) {
      const y = sy(tick);
      svg(chartStage,"line",{x1:65,x2:382,y1:y,y2:y,stroke:grid,"stroke-width":1});
      svg(chartStage,"text",{x:54,y:y+5,fill:muted,"font-size":16,"text-anchor":"end"},String(tick));
    }
    svg(chartStage,"path",{d:"M65 49V281H382",fill:"none",stroke:muted});
    svg(chartStage,"text",{x:28,y:29,fill:muted,"font-size":16},"Minutes of practice");
    if (isMean) {
      svg(chartStage,"rect",{x:177,y:sy(mean),width:92,height:281-sy(mean),fill:"#528f80"});
      svg(chartStage,"text",{x:223,y:sy(mean)-11,fill:paper,"font-size":16,"text-anchor":"middle"},`Mean: ${mean}`);
    } else {
      sinaPoints.forEach(({x,y,value}) => {
        const dot = svg(chartStage,"circle",{cx:x,cy:y,r:4.3,fill:graph.revealed && graph.task === "max" && value === max ? mint : paper,"data-session-value":value});
        svg(dot,"title",{},`${value} minutes`);
      });
    }
    svg(chartStage,"text",{x:223,y:310,fill:muted,"font-size":16,"text-anchor":"middle"},isMean ? "Mean only" : "Individual sessions");
    if (graph.revealed && (graph.task === "average" || !isMean)) {
      const value = graph.task === "average" ? mean : max;
      svg(chartStage,"line",{x1:66,x2:381,y1:sy(value),y2:sy(value),stroke:mint,"stroke-width":2,"stroke-dasharray":"3 4"});
      svg(chartStage,"text",{x:376,y:sy(value)-7,fill:mint,"font-size":16,"text-anchor":"end"},String(value));
    }
  }
  function resetGraph() {
    graph.revealed = false;
    say("chart-caption", graph.view === "mean" ? "The bar shows the mean duration. Individual session times are not shown." : "Each dot is one session. Its vertical position shows the duration. Wider areas indicate a greater concentration of sessions.");
    say("chart-question",graph.task === "max" ? "What is the longest practice time?" : "What is the mean practice time?");
    say("chart-feedback","Use the slider to estimate a value, or select Cannot determine.");
    drawChart();
  }
  select("chart", value => {choose("chart",value); graph.view = value; resetGraph();});
  select("chart-task", value => {choose("chart-task",value); graph.task = value; resetGraph();});
  estimate.addEventListener("input", () => {
    say("chart-value", `${estimate.value} min`);
    estimate.setAttribute("aria-valuetext", `${estimate.value} minutes`);
    if (graph.revealed) resetGraph();
  });
  const answerGraph = insufficient => {
    const target = graph.task === "max" ? max : mean;
    const underdetermined = graph.view === "mean" && graph.task === "max";
    const diff = Math.abs(Number(estimate.value)-target);
    if (underdetermined) {
      say("chart-feedback", `${insufficient ? "Correct. " : ""}The mean of ${mean} minutes does not determine the maximum. The Sina plot shows the individual values.`);
    } else if (insufficient) {
      say("chart-feedback", graph.task === "max" ? `The highest dot gives the maximum of ${max} minutes.` : graph.view === "mean" ? `The bar labels the mean at ${mean} minutes.` : `The mean is ${mean} minutes, calculated from all ${data.length} session times. The mean-only view labels this value directly.`);
    } else {
      say("chart-feedback", `The ${graph.task === "max" ? "maximum" : "mean"} is ${target} minutes. ${diff === 0 ? "Your estimate was correct." : `Your estimate differed by ${diff} ${diff === 1 ? "minute" : "minutes"}.`}`);
    }
    graph.revealed = true;
    drawChart();
  };
  on("chart-submit", () => answerGraph(false));
  on("chart-insufficient", () => answerGraph(true));
  resetGraph();

  // Same ambiguous stem and endings in both exposure paths.
  const examples = {
    mixed:[
      "The photographer guided the visitor to the entrance.",
      "The report edited by the assistant went to print.",
      "The pianist greeted the audience before the show."
    ],
    repeated:[
      "The visitor guided by the photographer found the entrance.",
      "The report edited by the assistant went to print.",
      "The pianist greeted by the audience waved before the show."
    ]
  };
  const language = {context:"mixed",step:0};
  const choices = get("sentence-choices"), next = get("sentence-next");
  function drawSentence() {
    const atTarget = language.step === 3;
    say("sentence-step", atTarget ? "Unfinished sentence" : `Example ${language.step+1} of 3`);
    say("sentence-text", atTarget ? "The athlete helped …" : examples[language.context][language.step]);
    next.hidden = atTarget;
    next.textContent = language.step === 2 ? "Read the opening" : "Next example";
    choices.hidden = !atTarget;
    all("[data-ending]").forEach(el => el.removeAttribute("aria-pressed"));
    say("sentence-feedback",atTarget ? "Select the continuation you initially expected." : "");
  }
  select("context", value => {choose("context",value); language.context = value; language.step = 0; drawSentence();});
  on("sentence-reset", () => {language.step = 0; drawSentence();});
  on("sentence-next", () => {
    if (language.step < 3) language.step++;
    drawSentence();
    if (language.step === 3) all("[data-ending]")[0].focus();
  });
  select("ending", value => {
    if (language.step !== 3) return;
    const sentence = get("sentence-text");
    const ending = document.createElement("strong");
    ending.textContent = value === "main" ? "the runner to the bench." : "by the coach";
    sentence.replaceChildren("The athlete helped ",ending,value === "relative" ? " thanked the team." : "");
    choose("ending",value);
    say("sentence-step","Selected interpretation");
    say("sentence-feedback", value === "main"
      ? "In this reading, “helped” is the main verb: the athlete helps the runner."
      : "In this reading, “helped by the coach” describes the athlete. “Thanked” is the main verb.");
  });
  drawSentence();
})();
