const { CARDS, ARCS, ENDINGS } = window.TheOvalContent;
const Music = window.TheOvalAudio;
const TheOvalCore = window.TheOvalCore;
const Art = window.TheOvalArt; // illustrations; the simulator runs without them

    // ═══════════════════════════════════════════════════════════
    // SETTINGS & CHEAT ENGINE
    // ═══════════════════════════════════════════════════════════
    function openSettings() {
      document.getElementById('settings').showModal();
    }

    function closeSettings() {
      document.getElementById('settings').close();
    }

    function changeTrack(val) {
      Music.setTrack(val);
      showNotif("Soundtrack profile updated.");
    }

    function toggleCheatMode() {
      const console = document.getElementById('cheat-console');
      const btn = document.getElementById('cheat-toggle-btn');

      if (console.style.display === 'flex') {
        console.style.display = 'none';
        btn.textContent = 'Enable Console';
        gs.cheatMode = false;
      } else {
        closeSettings(); // nothing behind an open dialog can be used
        console.style.display = 'flex';
        btn.textContent = 'Disable Console';
        gs.cheatMode = true;
        updateCheatUI();
        initDraggable(console, document.getElementById('cheat-handle'));
        showNotif("OVAL_CONSOLE_V1.0 ACTIVE");
      }
    }

    function initDraggable(el, handle) {
      let pos1 = 0, pos2 = 0, pos3 = 0, pos4 = 0;
      handle.onmousedown = dragMouseDown;

      function dragMouseDown(e) {
        e.preventDefault();
        pos3 = e.clientX;
        pos4 = e.clientY;
        document.onmouseup = closeDragElement;
        document.onmousemove = elementDrag;
      }

      function elementDrag(e) {
        e.preventDefault();
        pos1 = pos3 - e.clientX;
        pos2 = pos4 - e.clientY;
        pos3 = e.clientX;
        pos4 = e.clientY;
        el.style.top = (el.offsetTop - pos2) + "px";
        el.style.left = (el.offsetLeft - pos1) + "px";
        el.style.right = 'auto'; // Break fixed right anchor
      }

      function closeDragElement() {
        document.onmouseup = null;
        document.onmousemove = null;
      }
    }

    function updateCheatUI() {
      if (!gs.cheatMode) return;

      const varsWrap = document.getElementById('cheat-vars');
      const hiddenWrap = document.getElementById('cheat-hidden');

      // Main Stats
      const barKeys = {
        publicApproval: 'Approval',
        internationalTension: 'Tension',
        economicState: 'Economy',
        stateAuthority: 'Control',
        partyLoyalty: 'Loyalty'
      };

      varsWrap.innerHTML = Object.entries(barKeys).map(([key, label]) => `
        <div class="cheat-stat-row">
          <span>${label}: <span class="cheat-val">${Math.round(gs.bars[key])}</span></span>
          <div class="cheat-btn-group">
            <button type="button" class="cheat-btn" aria-label="Lower ${label} by 5" onclick="cheatModifyStat('${key}', -5)">-</button>
            <button type="button" class="cheat-btn" aria-label="Raise ${label} by 5" onclick="cheatModifyStat('${key}', 5)">+</button>
          </div>
        </div>
      `).join('');

      // Hidden Stats
      hiddenWrap.innerHTML = `
        <div>EMP: <span class="cheat-val">${Math.round(gs.empathy)}</span></div>
        <div>INT: <span class="cheat-val">${Math.round(gs.integrity)}</span></div>
        <div>COU: <span class="cheat-val">${Math.round(gs.courage)}</span></div>
        <div>IDEO: <span class="cheat-val">${Math.round(gs.ideologyScore)}</span></div>
      `;
    }

    function cheatModifyStat(key, delta) {
      gs.bars[key] = clamp(gs.bars[key] + delta, 0, 100);
      updateHUD(true);
      updateCheatUI();
    }

    function cheatAddTurn() {
      gs.turn = clamp(gs.turn + 1, 1, gs.maxTurns);
      updateHUD(true);
      updateCheatUI();
      showNotif("Executive Order: Time advanced.");
    }

    function cheatUnlockGallery() {
      gs.fullUnlock = true;
      showNotif("ALL FILES DECRYPTED. ACCESS GALLERY VIA MAIN MENU.");
    }

    // ═══════════════════════════════════════════════════════════
    // GAME STATE
    // ═══════════════════════════════════════════════════════════
    let gs;
    let awaitingContinue = false;
    let pendingAdvance = null;

    function initState(turns) {
      gs = TheOvalCore.createInitialState(Math.random, turns);
      awaitingContinue = false;
      pendingAdvance = null;
    }

    // ═══════════════════════════════════════════════════════════
    // HUD
    // ═══════════════════════════════════════════════════════════
    const clamp = TheOvalCore.clamp;

    const BAR_KEYS = { approval: 'publicApproval', tension: 'internationalTension', eco: 'economicState', unrest: 'stateAuthority', party: 'partyLoyalty' };

    // A bar's value and whether it is in its danger zone. The Convergence Route leaves halves: they are shown rounded.
    function readBar(k) {
      const value = clamp(k === 'energy' ? gs.energy : gs.bars[BAR_KEYS[k]], 0, 100);
      const danger = (k === 'tension' || k === 'unrest') ? value > 80 : value < (k === 'party' ? 20 : 25);
      return { value: Math.round(value), danger };
    }

    function updateHUD(animate) {
      const td = document.getElementById('turn-display');
      td.textContent = gs.turn;
      if (animate) { td.classList.remove('pop'); void td.offsetWidth; td.classList.add('pop'); }
      document.getElementById('turn-total').textContent = ' / ' + gs.maxTurns;
      document.getElementById('progress-fill').style.width = ((gs.turn - 1) / gs.maxTurns * 100) + '%';

      Object.keys(BAR_LABELS).forEach(k => {
        const { value, danger } = readBar(k);
        document.getElementById('val-' + k).textContent = value;
        document.getElementById('bar-' + k).style.width = value + '%';
        document.getElementById('brow-' + k).classList.toggle('danger', danger);
      });
      updateWindow();

      const arcLbl = document.getElementById('arc-label-hud');
      if (gs.activeArc) { arcLbl.style.display = ''; arcLbl.textContent = '⚡ ' + gs.activeArc.name.toUpperCase(); }
      else arcLbl.style.display = 'none';
    }

    // The view from the command deck; redrawn only when something in it changes.
    let windowKey = '';
    function updateWindow() {
      if (!Art) return;
      const view = Art.windowState(gs);
      const key = JSON.stringify(view);
      if (key === windowKey) return;
      windowKey = key;
      document.getElementById('window-scene').innerHTML = Art.windowScene(view);
    }

    // ═══════════════════════════════════════════════════════════
    // WHAT A CHOICE CHANGED
    // ═══════════════════════════════════════════════════════════
    const BAR_LABELS = { approval: 'Public Approval', tension: 'Interstellar Tension', eco: 'Economic State', unrest: 'State Control', party: 'Party Loyalty', energy: 'Energy Core' };

    // authority: State Control after the choice (gaining Control is good news only while it is below 70).
    function outcomeLines(choice, authority = gs.bars.stateAuthority) {
      return Object.keys(BAR_LABELS).filter(k => choice[k]).map(k => {
        const delta = choice[k];
        let isGood;
        if (k === 'unrest') isGood = authority >= 70 ? delta < 0 : delta > 0;
        else isGood = k === 'tension' ? delta < 0 : delta > 0;
        return { key: k, label: BAR_LABELS[k], change: (delta > 0 ? '+' : '-') + Math.round(Math.abs(delta)), isGood };
      });
    }

    const changeChips = lines => lines.map(l => `<span class="change ${l.isGood ? 'good' : 'bad'}"><span>${l.label}</span> <b>${l.change}</b></span>`).join('');

    // Shows each change next to its bar until the next turn.
    function showDeltas(lines) {
      lines.forEach(l => {
        const el = document.getElementById('delta-' + l.key);
        el.textContent = l.change;
        el.className = 'bar-delta show ' + (l.isGood ? 'good' : 'bad');
      });
    }

    function clearDeltas() {
      Object.keys(BAR_LABELS).forEach(k => {
        const el = document.getElementById('delta-' + k);
        el.textContent = '';
        el.className = 'bar-delta';
      });
    }

    // ═══════════════════════════════════════════════════════════
    // CARD RENDERING
    // ═══════════════════════════════════════════════════════════
    // Fills the situation panel. art: a card topic or an arc id.
    function showSituation(art, tag, title, body) {
      const card = document.getElementById('card');
      card.style.animation = 'none';
      void card.offsetWidth; // restart the entry animation
      card.style.animation = '';
      if (Art) document.getElementById('card-art').innerHTML = Art.sceneArt(art, title);
      document.getElementById('card-tag').textContent = tag;
      document.getElementById('card-title').textContent = title;
      document.getElementById('card-body').textContent = body;
    }

    // locked: options the Party has closed this turn.
    function renderCard(card, topic, locked = []) {
      updateDirectivesHUD(topic);
      showSituation(topic, topic.toUpperCase().replace('CIVILRIGHTS', 'CIVIL RIGHTS'), card.title, card.body);
      renderChoiceCards(card.choices, topic, card.title, false);
      const options = document.querySelectorAll('.choice-card');
      locked.forEach(i => {
        options[i].disabled = true;
        options[i].style.pointerEvents = 'none'; // how tools/sim/oval.js knows the option is closed
        options[i].classList.add('locked');
        const note = document.createElement('span');
        note.className = 'choice-lock';
        note.textContent = '🔒 Labeled Disloyal. Blocked by Party.';
        options[i].appendChild(note);
      });
      saveRun({ card, topic, locked });
    }

    function renderArcAct(arc, actIdx) {
      if (arc.id === 'convergence_route') document.getElementById('hud').style.display = 'none';
      updateDirectivesHUD();
      const act = TheOvalCore.resolveAct(arc.acts[actIdx], gs);
      showSituation(arc.id, act.tag, act.title, act.body);
      renderChoiceCards(act.choices, 'arc', act.title, true);
      updateHUD(false);
      saveRun({});
    }

    function getChoiceOutcomeText(originalChoice, effectiveChoice, topic) {
      if (originalChoice && originalChoice.resignation) return gs.resigned ? originalChoice.outcomeAccepted : originalChoice.outcomeRefused;
      if (originalChoice && originalChoice.outcome) return originalChoice.outcome;
      // Describe only; state changes happen once, in TheOvalCore.applyChoice.
      // (This used to add the deltas to gs a second time, under the wrong bar keys.)
      const positives = [];
      const negatives = [];
      outcomeLines(effectiveChoice).forEach(line => {
        (line.isGood ? positives : negatives).push(line.label);
      });

      if (topic === 'environment' && negatives.includes('State Control')) return 'The policy stabilizes supply quickly, but environmental and community costs spark new backlash.';
      if (positives.length && negatives.length) return `Short-term gains for ${positives.join(', ')} come with pressure on ${negatives.join(', ')}.`;
      if (positives.length) return `The move lands well and improves ${positives.join(', ')}.`;
      if (negatives.length) return `The decision carries risk, with strain concentrated on ${negatives.join(', ')}.`;
      return 'Impact is limited for now, but stakeholders will watch implementation closely.';
    }

    // Every option is readable at once. The first tap selects one, a second tap on it confirms.
    let optionId = 0;
    let confirmReady = false; // stops a double tap from confirming by accident
    let confirmTimer = null;

    function renderChoiceCards(choices, topic, cardTitle, isArc) {
      awaitingContinue = false;
      pendingAdvance = null;
      clearDeltas();
      const result = document.getElementById('result');
      result.hidden = true;
      result.innerHTML = '';
      const wrap = document.getElementById('choices');
      wrap.hidden = false;
      wrap.innerHTML = '';
      // Option id -> its choice and stage: 0 shown, 1 selected, 2 confirmed. Also read by tools/sim/oval.js.
      window.cardFlipStates = {};
      choices.forEach((c, i) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.id = 'option-' + (++optionId);
        btn.className = 'choice-card';
        btn.style.setProperty('--i', i);
        btn.innerHTML = `<span class="choice-num">${i + 1}</span><span class="choice-text">${c.text}</span><span class="choice-hint">Tap again to confirm</span>`;
        btn.onclick = () => onCardClick(btn, btn.id);
        window.cardFlipStates[btn.id] = { stage: 0, choice: c, cardTitle, topic, isArc };
        wrap.appendChild(btn);
      });
    }

    function onCardClick(btn, cardId) {
      const state = window.cardFlipStates[cardId];
      if (awaitingContinue || !state) return;
      if (state.stage === 0) selectOption(btn, state);
      else if (state.stage === 1 && confirmReady) confirmOption(state);
    }

    function selectOption(btn, state) {
      document.querySelectorAll('.choice-card').forEach(el => {
        window.cardFlipStates[el.id].stage = 0;
        el.classList.remove('selected');
        el.setAttribute('aria-pressed', 'false');
      });
      state.stage = 1;
      btn.classList.add('selected');
      btn.setAttribute('aria-pressed', 'true');
      confirmReady = false;
      clearTimeout(confirmTimer);
      confirmTimer = setTimeout(() => { confirmReady = true; }, 300);
    }

    function confirmOption(state) {
      const { choice, cardTitle, topic, isArc } = state;
      state.stage = 2;

      // Apply game state changes first, then show what actually changed.
      // Delta caps, arc multipliers and the 0-100 limits mean the raw card numbers
      // can differ from the real change, so the result shows the measured difference.
      const { effective: effectiveChoice, applied } = TheOvalCore.applyChoice(gs, choice, topic, isArc, cardTitle);
      if (gs.cheatMode) updateCheatUI();
      const lines = outcomeLines(applied);
      updateHUD(false);
      showDeltas(lines);

      document.getElementById('choices').hidden = true;
      const result = document.getElementById('result');
      result.innerHTML = `
        <p class="label">Your decision</p>
        <p class="result-choice">${choice.text}</p>
        <p class="result-text">${getChoiceOutcomeText(choice, applied, topic)}</p>
        <div class="changes">${lines.length
          ? changeChips(lines)
          : '<span class="change">No immediate stat movement.</span>'}</div>
        <button type="button" id="continue-btn" class="btn primary" onclick="continueAfterChoice()">Continue →</button>`;
      result.hidden = false;
      const button = document.getElementById('continue-btn');
      button.focus({ preventScroll: true });
      setTimeout(() => button.scrollIntoView({ block: 'nearest' }), 0); // once the Vietnamese text has set the height

      pendingAdvance = { isArc, effectiveChoice };
      awaitingContinue = true;
      saveRun({ pending: pendingAdvance }); // the choice counts even if the page is closed now
      closeTip();
      tip('solo-result');
    }

    function continueAfterChoice() {
      if (!awaitingContinue || !pendingAdvance) return;
      const next = pendingAdvance;
      awaitingContinue = false;
      pendingAdvance = null;
      closeTip();
      document.getElementById('notices').innerHTML = ''; // they belong to the turn that raised them
      window.scrollTo(0, 0);
      advanceRun(next);
      focusSituation();
    }

    function advanceRun(next) {
      if (next.isArc) advanceArc(next.effectiveChoice);
      else advanceTurn();
    }

    // Brings the bars back when an arc closes.
    function closeArcView() {
      document.getElementById('hud').style.display = '';
      Music.updateAtmosphere(false);
    }

    // The rules decide what follows an arc choice (TheOvalCore.advanceArc); this shows it.
    function advanceArc(choice) {
      const step = TheOvalCore.advanceArc(gs, choice);
      if (step.end) {
        closeArcView();
        showEndScreen(step.override);
        return;
      }
      if (step.act !== undefined) {
        renderArcAct(gs.activeArc, step.act);
        return;
      }
      closeArcView();
      advanceTurn();
    }

    // Between turns the rules (TheOvalCore.nextTurn) move the run on; this shows the next card or the end.
    function advanceTurn() {
      const step = TheOvalCore.nextTurn(gs);
      step.notices.forEach(showNotice);
      if (step.notices.some(n => n.startsWith('⚠'))) tip('solo-crisis');
      if (step.end) {
        updateHUD(false);
        showEndScreen();
        return;
      }
      // Counted once per run: the new turn is saved below, before the page can be reloaded.
      if ([5, 10, 20, 30].includes(gs.turn)) sendStat({ event: 'oval_turn', turn: gs.turn });
      if (step.arcStarted) showArcTriggerOverlay(step.arcStarted.name);
      updateHUD(true);
      if (gs.cheatMode) updateCheatUI();
      if (gs.activeArc) {
        Music.updateAtmosphere(true);
        renderArcAct(gs.activeArc, gs.activeArcActIndex);
      } else {
        Music.updateAtmosphere(false);
        const gift = TheOvalCore.giftCard(gs);
        if (gift) renderCard(gift, 'gift');
        else renderNextCard();
      }
    }

    function showArcTriggerOverlay(name) {
      tip('solo-arc');
      const el = document.createElement('div');
      el.className = 'arc-overlay';
      el.innerHTML = `<div class="arc-overlay-label">Story Arc Activated</div><div class="arc-overlay-line"></div><div class="arc-overlay-title">⚡ ${name}</div><div class="arc-overlay-line"></div>`;
      document.body.appendChild(el);
      setTimeout(() => el.remove(), 2500);
      showNotif('⚡ Arc triggered: ' + name);
    }

    // What very high or low bars do to this card (the rules: drawCard and checkFailSafes in app/game-core.js).
    // They change neither gifts nor the acts of a story arc (no topic).
    function updateDirectivesHUD(topic) {
      const hud = document.getElementById('active-directives');
      const drawn = topic && topic !== 'gift';

      let lines = [];
      if (drawn && gs.bars.publicApproval >= 80) lines.push(`<div class="directive-line directive-good"><span class="directive-icon">✦</span> Public Approval is at 80 or more: this turn the Economy does better, but Approval rises only half as much.</div>`);
      if (drawn && gs.bars.stateAuthority >= 80) lines.push(`<div class="directive-line directive-bad"><span class="directive-icon">✦</span> State Control is at 80 or more: this turn Approval falls further and rises less.</div>`);
      if (topic === 'scandal' && gs.bars.partyLoyalty >= 80) lines.push(`<div class="directive-line directive-good"><span class="directive-icon">✦</span> Party Loyalty is at 80 or more: in this scandal the other bars fall less, but Party Loyalty falls further.</div>`);
      if (topic && gs.bars.stateAuthority < 30) lines.push(`<div class="directive-line directive-bad"><span class="directive-icon">✦</span> State Control is below 30: Party Loyalty drops by 1 every turn.</div>`);

      if (lines.length > 0) {
        hud.innerHTML = lines.join('');
        hud.style.display = 'flex';
      } else {
        hud.style.display = 'none';
      }
    }

    function renderNextCard() {
      const { card, topic } = TheOvalCore.drawCard(gs);
      // Low Party Loyalty can lock two options.
      const locked = TheOvalCore.partyLock(gs, card.choices.length);
      renderCard(card, topic, locked);
      if (locked.length) showNotice('⚠ Warning: Low Party Loyalty restricted your options.');
    }

    // ═══════════════════════════════════════════════════════════
    // END SCREEN
    // ═══════════════════════════════════════════════════════════
    const BAR_NAMES = { approval: 'Approval', tension: 'Tension', eco: 'Economy', unrest: 'Control', party: 'Loyalty', energy: 'Energy' };

    // Said on the end screen when the term was cut short (The Lazarus Protocol tells its own story).
    const END_REASONS = {
      economy: 'The economy collapsed and took your term with it.',
      party: 'Your own party voted you out of office.',
      revolution: 'The revolution drove you out of office.'
    };

    // The picture of a turning point: its card topic, or the arc its act belongs to.
    function turningPointArt(point) {
      const arc = point.topic === 'ARC' && ARCS.find(a => a.acts.some(act => act.title === point.card));
      return Art.sceneArt(arc ? arc.id : point.topic.toLowerCase().replace(' ', ''), point.card);
    }

    function showEndScreen(choiceOverride) {
      clearRun();
      closeTip();
      document.getElementById('app').style.display = 'none';
      window.scrollTo(0, 0);
      const ending = TheOvalCore.resolveEnding(gs, choiceOverride);
      const firstTime = rememberEnding(ending.id);
      const reason = END_REASONS[gs.endedBy];
      sendStat({ event: 'oval_end', ending: ending.title, turn: gs.turn, minutes: (Date.now() - runStartedAt) / 60000 });
      const axes = TheOvalCore.moralAxes(gs);
      const summary = TheOvalCore.runSummary(gs);
      const tone = Art ? Art.endingTone(ending.id) : '';

      const axisHtml = axes.map(a => `
            <div class="axis">
              <div class="axis-labels"><span${a.pct < 48 ? ' class="lean"' : ''}>${a.left}</span><span${a.pct > 52 ? ' class="lean"' : ''}>${a.right}</span></div>
              <div class="axis-track" id="ax-${a.id}" style="--p: 50"><div class="axis-fill"></div><div class="axis-marker"></div></div>
            </div>`).join('');
      const barHtml = Object.keys(BAR_NAMES).map(k => {
        const { value, danger } = readBar(k);
        return `
              <div class="bar-row bar-${k}${danger ? ' danger' : ''}">
                <div class="bar-label"><span>${BAR_NAMES[k]}</span><span class="bar-val">${value}</span></div>
                <div class="bar-bg"><div class="bar-fill" style="width: ${value}%"></div></div>
              </div>`;
      }).join('');
      const pointHtml = summary.turningPoints.map(d => `
              <li class="point">
                ${Art ? turningPointArt(d) : ''}
                <div class="point-text">
                  <p class="point-turn"><b>Turn ${d.turn}</b> <span>${d.topic}</span></p>
                  <h3>${d.card}</h3>
                  <p>${d.choice}</p>
                  <div class="changes">${changeChips(outcomeLines(d.applied, d.authority))}</div>
                </div>
              </li>`).join('');
      const arcHtml = summary.arcs.map(a => `
              <li class="arc-met">${Art ? Art.sceneArt(a.id, a.name) : ''}<div><h3>${a.name}</h3><p>${a.completed ? 'Completed' : 'Unfinished'}</p></div></li>`).join('');

      const end = document.getElementById('end-screen');
      end.style.display = 'block';
      end.innerHTML = `
        <section class="hero end-hero" style="--tone: ${tone}">
          <div class="end-copy">
            <p class="eyebrow"><span>Your term is over</span> · <span>Turn ${gs.turn}</span> <span>/ ${gs.maxTurns}</span></p>
            ${reason ? `<p class="end-reason">${reason}</p>` : ''}
            <div class="end-seal">${Art ? Art.endingSeal(ending.id) : ending.emoji}${firstTime ? '<span class="new-ending">New ending</span>' : ''}</div>
            <h1 id="end-title" tabindex="-1" class="end-title">${ending.title}</h1>
            <p class="end-tagline">${ending.tagline}</p>
            <p class="end-narrative">${ending.narrative}</p>
            <p class="end-profile"><span class="label">Remembered as</span> <b>${ending.profile}</b></p>
            <div class="btn-row">
              <button type="button" class="btn primary" onclick="restartGame()">Play Again</button>
              <button type="button" class="btn" onclick="showGallery()">Archives</button>
            </div>
            <p class="found">${endingsFound()}</p>
            ${firstTime ? '<p class="title-unlocked">You can now wear it as a title in <a href="world.html">Fleet Council</a></p>' : ''}
          </div>
          <div class="hero-art">${Art ? Art.windowScene(Object.assign(Art.windowState(gs), { tone })) : ''}</div>
        </section>
        <div class="end-grid">
          <section class="panel"><h2>Moral Profile</h2>${axisHtml}
          </section>
          <section class="panel"><h2>The station you leave behind</h2>
            <div class="bars-grid">${barHtml}
            </div>
          </section>
          <section class="panel wide"><h2>Turning Points</h2>
            ${pointHtml ? `<ol class="points">${pointHtml}</ol>` : '<p class="none">No choice moved the bars this run.</p>'}
          </section>
          <section class="panel wide"><h2>Story Arcs Met</h2>
            ${arcHtml ? `<ul class="arcs-met">${arcHtml}</ul>` : '<p class="none">No story arc this run.</p>'}
          </section>
        </div>
        <div class="btn-row end-foot">
          <button type="button" class="btn primary" onclick="restartGame()">Play Again</button>
          <button type="button" class="btn" onclick="shareToX('${ending.id}')">Share on X</button>
          <button type="button" class="btn" onclick="mockMintNFT()">Mint Legacy NFT (demo)</button>
        </div>`;
      document.getElementById('end-title').focus({ preventScroll: true });
      // The markers slide from the middle to where this run leaned.
      setTimeout(() => axes.forEach(a => document.getElementById('ax-' + a.id).style.setProperty('--p', a.pct)), 400);
    }

    // ═══════════════════════════════════════════════════════════
    // ARCHIVES
    // ═══════════════════════════════════════════════════════════
    // The ids of the endings this player has reached stay in this browser (listed in feedback.html#privacy).
    const ENDINGS_KEY = 'oval.endings';

    function reachedEndings() {
      try {
        const saved = JSON.parse(localStorage.getItem(ENDINGS_KEY)) || [];
        return ENDINGS.map(e => e.id).filter(id => saved.includes(id));
      } catch (error) {
        return [];
      }
    }

    // True when the ending is new to this player.
    function rememberEnding(id) {
      const reached = reachedEndings();
      if (reached.includes(id)) return false;
      try { localStorage.setItem(ENDINGS_KEY, JSON.stringify(reached.concat(id))); } catch (error) { return false; }
      return true;
    }

    const endingsFound = () => `Endings reached: ${reachedEndings().length} / ${ENDINGS.length}`;

    const ARC_TRIGGERS = {
      convergence_route: 'From turn 6: Interstellar Tension above 80% for 3 turns (or 98%)',
      the_scandal: 'Party Loyalty &lt; 30%',
      revolution: 'State Control below 30% for 3 turns (or below 25%) while Approval is under 55%, or after turn 10, Approval below 10% for 3 turns',
      legacy: 'The last turn of the run (20, 30 or 40)'
    };
    let archivesFrom = 'app'; // the screen to go back to
    let archivesButton = null; // and the button that opened them

    // Everything starts closed, so nothing is given away until the player opens it.
    function showGallery() {
      const gallery = document.getElementById('gallery');
      if (gallery.style.display === 'block') return;
      const end = document.getElementById('end-screen');
      archivesFrom = end.style.display === 'block' ? 'end-screen' : 'app';
      archivesButton = document.activeElement;
      document.getElementById(archivesFrom).style.display = 'none';

      const reached = reachedEndings();
      const open = gs.fullUnlock ? ' open' : ''; // the console's "Decrypt All Files"
      const entry = (title, body, choices) => `
            <details class="entry"${open}><summary>${title}</summary>
              <p>${body}</p>
              <ol>${choices.map(ch => `<li><b>${ch.text}</b><span>${ch.outcome}</span></li>`).join('')}</ol>
            </details>`;
      const file = (kind, name, note, intro, entries) => `
          <details class="file"${open}><summary>${Art ? Art.sceneArt(kind, name) : ''}<span class="file-name"><b>${name}</b> <small>${note}</small></span></summary>
            ${intro}<div class="entries">${entries}</div>
          </details>`;

      gallery.innerHTML = `
        <header class="topbar archive-top">
          <button type="button" class="btn small" onclick="backFromGallery()">← Return</button>
          <h1 id="archive-title" tabindex="-1">The Oval Archives</h1>
        </header>
        <div class="archive-main">
        <p class="lead">Every file gives part of the story away. Open one only when you want to know.</p>
        <details class="archive" open><summary><h2>${endingsFound()}</h2></summary>
          <div class="endings">${ENDINGS.map(e => `
            <details class="ending${reached.includes(e.id) ? ' reached' : ''}" style="--tone: ${Art ? Art.endingTone(e.id) : ''}"${open}><summary>${Art ? Art.endingSeal(e.id) : e.emoji}<span>${e.title}</span>${reached.includes(e.id) ? '<small>Reached</small>' : ''}</summary>
              <div class="ending-text">
                <p class="end-tagline">${e.tagline}</p>
                <p>${e.narrative}</p>
                <p class="end-profile"><span class="label">Remembered as</span> <b>${e.profile}</b></p>
              </div>
            </details>`).join('')}
          </div>
        </details>
        <details class="archive"${open}><summary><h2>Story Arcs (${ARCS.length})</h2></summary>${ARCS.map(a => file(a.id, a.name, a.acts.length + '-act arc',
          `<p class="file-intro"><b>Trigger Condition:</b> <span>${ARC_TRIGGERS[a.id]}</span></p>`,
          a.acts.map(raw => TheOvalCore.resolveAct(raw, gs)).map((act, i) => entry(`Act ${i + 1}: ${act.title}`, act.body, act.choices)).join(''))).join('')}
        </details>
        <details class="archive"${open}><summary><h2>Classified Decision Files (${Object.values(CARDS).flat().length})</h2></summary>${Object.entries(CARDS).map(([topic, cards]) =>
          file(topic, TheOvalCore.topicLabel(topic), cards.length + ' files', '', cards.map(card => entry(card.title, card.body, card.choices)).join(''))).join('')}
        </details>
        </div>`;
      gallery.style.display = 'block';
      window.scrollTo(0, 0);
      document.getElementById('archive-title').focus({ preventScroll: true });
    }

    function backFromGallery() {
      document.getElementById('gallery').style.display = 'none';
      document.getElementById(archivesFrom).style.display = 'block';
      window.scrollTo(0, 0);
      archivesButton.focus({ preventScroll: true });
    }

    // ═══════════════════════════════════════════════════════════
    // MUSIC BUTTON
    // ═══════════════════════════════════════════════════════════
    function toggleMusic() {
      const playing = Music.toggle();
      const btn = document.getElementById('music-btn');
      if (playing) { btn.textContent = '♩ On'; btn.classList.add('playing'); }
      else { btn.textContent = '♩ Music'; btn.classList.remove('playing'); }
    }

    // ═══════════════════════════════════════════════════════════
    // NOTIFICATION
    // ═══════════════════════════════════════════════════════════
    function addNote(boxId, msg) {
      const note = document.createElement('div');
      note.className = 'notif' + (msg.startsWith('⚠') ? ' warn' : '');
      note.textContent = msg;
      document.getElementById(boxId).appendChild(note);
      return note;
    }

    // What the rules say about this turn stands above its situation until the next one.
    function showNotice(msg) {
      addNote('notices', msg);
    }

    // Everything else floats at the top of the page for a moment.
    function showNotif(msg) {
      const note = addNote('notif', msg);
      setTimeout(() => note.remove(), 3500);
    }

    // ═══════════════════════════════════════════════════════════
    // CHEAT CODE
    // ═══════════════════════════════════════════════════════════
    let cheatFrom = null; // where the keyboard was when the box opened

    // F opens the box, but not with Ctrl, Alt or Cmd (Ctrl+F is the browser's search) or behind the settings.
    function onKey(e) {
      const inp = document.getElementById('cheat-input');
      const plainF = (e.key === 'f' || e.key === 'F') && !e.ctrlKey && !e.metaKey && !e.altKey;
      if (plainF && e.target !== inp && !document.getElementById('settings').open) {
        cheatFrom = document.activeElement;
        inp.classList.add('show'); inp.focus(); e.preventDefault();
      }
      if (e.key === 'Escape') closeCheatInput();
    }
    document.addEventListener('keydown', onKey);

    function closeCheatInput() {
      const inp = document.getElementById('cheat-input');
      if (!inp.classList.contains('show')) return;
      inp.classList.remove('show');
      cheatFrom.focus({ preventScroll: true });
    }

    function handleCheat(e) {
      if (e.key === 'Enter') {
        const v = e.target.value.trim().toUpperCase();
        e.target.value = '';
        closeCheatInput();
        if (v === 'FULLUNLOCK') {
          gs.fullUnlock = true;
          showGallery();
          document.querySelectorAll('#gallery details').forEach(file => { file.open = true; }); // the Archives may be open already
          showNotif('🔓 Gallery Unlocked');
        } else showNotif('Unknown code: ' + v);
      }
    }

    // ═══════════════════════════════════════════════════════════
    // GAME FLOW
    // ═══════════════════════════════════════════════════════════
    // Anonymous play counters (no name or id is sent): see feedback.html#privacy.
    // From a file or from GitHub Pages, where there is no game server, nothing is sent.
    let runStartedAt = 0;
    function sendStat(body) {
      if (typeof fetch !== 'function' || !/^https?:$/.test(location.protocol) || /\.github\.io$/.test(location.hostname)) return;
      fetch('api/stats', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), keepalive: true })
        .catch(() => {});
    }

    // First-game tips (app/tips.js); shown once each, skipped when tips.js is not loaded.
    function tip(id) {
      if (window.TheOvalTips) window.TheOvalTips.show(id);
    }

    // A tip is about what is on screen: it goes when the game moves on.
    function closeTip() {
      if (window.TheOvalTips) window.TheOvalTips.clear();
    }

    // Keyboard players carry on from the new situation.
    function focusSituation() {
      document.getElementById('card-title').focus({ preventScroll: true });
    }

    // turns: 20, 30 or 40 (the default, the full story).
    function startGame(mode, turns) {
      if (mode !== 'normal') return;
      initState(turns);
      runStartedAt = Date.now();
      sendStat({ event: 'oval_start', turns: gs.maxTurns });
      openGameScreen();
      renderNextCard();
      focusSituation();
      tip('solo-bars');
      tip('solo-card');
    }

    function openGameScreen() {
      document.getElementById('title-screen').style.display = 'none';
      document.getElementById('game-screen').style.display = 'block';
      document.getElementById('hud').style.display = '';
      document.getElementById('notices').innerHTML = '';
      window.scrollTo(0, 0);
      updateHUD(false);
    }

    // Back to the title screen (Play Again, or leaving a run that stays saved).
    function restartGame() {
      document.getElementById('game-screen').style.display = 'none';
      document.getElementById('end-screen').style.display = 'none';
      document.getElementById('gallery').style.display = 'none';
      document.getElementById('app').style.display = 'block';
      document.getElementById('title-screen').style.display = 'flex';
      window.scrollTo(0, 0);
      closeTip();
      refreshTitle();
      document.getElementById('game-title').focus({ preventScroll: true });
    }

    // ═══════════════════════════════════════════════════════════
    // SAVED RUN
    // ═══════════════════════════════════════════════════════════
    // The run in progress stays in this browser (listed in feedback.html#privacy), so a closed tab or a
    // phone that reloads the page loses nothing. TheOvalCore.packRun and unpackRun define what is kept.
    const SAVE_KEY = 'oval.run';

    function saveRun(view) {
      if (!gs.definingChoices.length) return; // a new run replaces the saved one only after its first decision
      const played = Date.now() - runStartedAt;
      try { localStorage.setItem(SAVE_KEY, TheOvalCore.packRun(gs, Object.assign({ played }, view))); } catch (error) { /* not saved */ }
    }

    function loadRun() {
      try { return TheOvalCore.unpackRun(localStorage.getItem(SAVE_KEY)); } catch (error) { return null; }
    }

    function clearRun() {
      try { localStorage.removeItem(SAVE_KEY); } catch (error) { /* nothing was saved */ }
    }

    // The title screen shows what this player left here: a run to continue and the endings reached.
    function refreshTitle() {
      const run = loadRun();
      document.getElementById('resume').hidden = !run;
      document.getElementById('title-screen').classList.toggle('has-run', !!run);
      if (run) document.getElementById('resume-turn').textContent = `Turn ${run.state.turn} / ${run.state.maxTurns}`;
      const found = document.getElementById('endings-found');
      found.hidden = !reachedEndings().length;
      found.textContent = endingsFound();
    }

    function resumeGame() {
      const run = loadRun();
      if (!run) return refreshTitle();
      const { pending, card, topic, locked, played } = run.view;
      gs = run.state;
      runStartedAt = Date.now() - played;
      openGameScreen();
      Music.updateAtmosphere(!!gs.activeArc);
      if (pending) advanceRun(pending);
      else if (gs.activeArc) renderArcAct(gs.activeArc, gs.activeArcActIndex);
      else renderCard(card, topic, locked);
      focusSituation();
    }

    // ═══════════════════════════════════════════════════════════
    // WEB3 MOCK LOGIC (HACKATHON DEMO)
    // ═══════════════════════════════════════════════════════════

    // MOCK SUI WALLET CONNECTION
    function mockConnect() {
      const btn = document.getElementById('connect-wallet');
      if(!btn) return;
      
      btn.textContent = "⌛ CONNECTING...";
      
      setTimeout(() => {
        btn.textContent = "0x7a2d...3f1e · DEMO WALLET";
        showNotif("Demo wallet connected. No real Sui connection is made.");
      }, 1500);
    }

    // MOCK NFT MINTING
    function mockMintNFT() {
      showNotif("Preparing demo mint...");

      setTimeout(() => {
        alert("🎉 Demo complete\n\nThis is a preview of how a Legacy NFT ('Lazarus Fragment') would be minted on Sui.\nNo transaction was sent and nothing was recorded on-chain.");
        showNotif("Demo mint finished (no real transaction).");
      }, 1200);
    }

    // SHARE ON X: how this run ended, in the language on screen, with a link to the game
    function shareToX(endingId) {
      const I18n = window.TheOvalI18n;
      const { title } = ENDINGS.find(e => e.id === endingId);
      const text = `I ruled The Oval for ${gs.turn} turns and got the ending “${title}” (Approval ${Math.round(gs.bars.publicApproval)}, Economy ${Math.round(gs.bars.economicState)}). Which ending would you get? #TheOval`;
      const link = 'https://fleet-council.onrender.com/' + (I18n ? '?lang=' + I18n.lang : '');
      const url = `https://twitter.com/intent/tweet?text=${encodeURIComponent(I18n ? I18n.t(text) : text)}&url=${encodeURIComponent(link)}`;
      window.open(url, '_blank');
    }

    initState();
    refreshTitle();
    if (Art) {
      document.querySelectorAll('[data-emblem]').forEach(el => { el.innerHTML = Art.emblem(); });
      document.getElementById('title-window').innerHTML = Art.windowScene({ hostile: 2, traders: 3, lights: 48, lamps: 10 });
    }
