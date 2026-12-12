const { CARDS, ARCS, ENDINGS } = window.TheOvalContent;
const Music = window.TheOvalAudio;
const TheOvalCore = window.TheOvalCore;
const Art = window.TheOvalArt; // illustrations; the simulator runs without them

    // ═══════════════════════════════════════════════════════════
    // SETTINGS & CHEAT ENGINE
    // ═══════════════════════════════════════════════════════════
    function openSettings() {
      document.getElementById('settings-modal-overlay').classList.add('active');
    }

    function closeSettings() {
      document.getElementById('settings-modal-overlay').classList.remove('active');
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
        stateAuthority: 'Authority',
        partyLoyalty: 'Loyalty'
      };

      varsWrap.innerHTML = Object.entries(barKeys).map(([key, label]) => `
        <div class="cheat-stat-row">
          <span>${label}: <span class="cheat-val">${gs.bars[key]}</span></span>
          <div class="cheat-btn-group">
            <button class="cheat-btn" onclick="cheatModifyStat('${key}', -5)">-</button>
            <button class="cheat-btn" onclick="cheatModifyStat('${key}', 5)">+</button>
          </div>
        </div>
      `).join('');

      // Hidden Stats
      hiddenWrap.innerHTML = `
        <div>EMP: <span class="cheat-val">${gs.empathy}</span></div>
        <div>INT: <span class="cheat-val">${gs.integrity}</span></div>
        <div>COU: <span class="cheat-val">${gs.courage}</span></div>
        <div>IDEO: <span class="cheat-val">${gs.ideologyScore}</span></div>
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
    let galleryLastScreen = 'title-screen';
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

    function updateHUD(animate) {
      const td = document.getElementById('turn-display');
      td.textContent = gs.turn;
      if (animate) { td.classList.remove('pop'); void td.offsetWidth; td.classList.add('pop'); }
      document.getElementById('turn-total').textContent = ' / ' + gs.maxTurns;
      document.getElementById('progress-fill').style.width = ((gs.turn - 1) / gs.maxTurns * 100) + '%';

      const mapKeys = { approval: 'publicApproval', tension: 'internationalTension', eco: 'economicState', unrest: 'stateAuthority', party: 'partyLoyalty' };
      ['approval', 'tension', 'eco', 'unrest', 'party'].forEach(k => {
        const stateKey = mapKeys[k];
        const v = clamp(gs.bars[stateKey], 0, 100);
        document.getElementById('val-' + k).textContent = v;
        document.getElementById('bar-' + k).style.width = v + '%';
        const row = document.getElementById('brow-' + k);
        const danger = (k === 'approval' && v < 25) || (k === 'tension' && v > 80) || (k === 'eco' && v < 25) || (k === 'unrest' && v > 80) || (k === 'party' && v < 20);
        row.classList.toggle('danger', danger);
      });
      if (gs.energy !== undefined) {
        document.getElementById('val-energy').textContent = gs.energy;
        document.getElementById('bar-energy').style.width = gs.energy + '%';
        const erow = document.getElementById('brow-energy');
        erow.classList.toggle('danger', gs.energy < 25); // Under 25% will auto-flash red
      }
      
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

    function outcomeLines(choice) {
      return Object.keys(BAR_LABELS).filter(k => choice[k]).map(k => {
        const delta = choice[k];
        let isGood;
        if (k === 'unrest') isGood = gs.bars.stateAuthority >= 70 ? delta < 0 : delta > 0;
        else isGood = k === 'tension' ? delta < 0 : delta > 0;
        return { key: k, label: BAR_LABELS[k], change: (delta > 0 ? '+' : '') + delta, isGood };
      });
    }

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

    function renderCard(card, topic) {
      showSituation(topic, topic.toUpperCase().replace('CIVILRIGHTS', 'CIVIL RIGHTS'), card.title, card.body);
      renderChoiceCards(card.choices, topic, card.title, false);
    }

    function renderArcAct(arc, actIdx) {
      if (arc.id === 'convergence_route') document.getElementById('hud').style.display = 'none';
      const act = TheOvalCore.resolveAct(arc.acts[actIdx], gs);
      showSituation(arc.id, act.tag, act.title, act.body);
      renderChoiceCards(act.choices, 'arc', act.title, true);
      updateHUD(false);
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
        <div class="result-changes">${lines.length
          ? lines.map(l => `<span class="change ${l.isGood ? 'good' : 'bad'}"><span>${l.label}</span> <b>${l.change}</b></span>`).join('')
          : '<span class="change">No immediate stat movement.</span>'}</div>
        <button type="button" id="continue-btn" class="btn primary" onclick="continueAfterChoice()">Continue →</button>`;
      result.hidden = false;
      const button = document.getElementById('continue-btn');
      button.focus({ preventScroll: true });
      button.scrollIntoView({ block: 'nearest' });

      pendingAdvance = { isArc, effectiveChoice };
      awaitingContinue = true;
      tip('solo-result');
    }

    function continueAfterChoice() {
      if (!awaitingContinue || !pendingAdvance) return;
      const next = pendingAdvance;
      awaitingContinue = false;
      pendingAdvance = null;
      window.scrollTo(0, 0);
      if (next.isArc) advanceArc(next.effectiveChoice);
      else advanceTurn();
      // Keyboard players carry on from the new situation.
      document.getElementById('card-title').focus({ preventScroll: true });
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
      step.notices.forEach(showNotif);
      if (step.notices.some(n => n.startsWith('⚠'))) tip('solo-crisis');
      if (step.end) {
        updateHUD(false);
        showEndScreen(step.override);
        return;
      }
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

    function updateDirectivesHUD() {
      const hud = document.getElementById('active-directives');
      if (!gs.bars) return;

      let lines = [];
      if (gs.bars.publicApproval >= 80) lines.push(`<div class="directive-line directive-good"><span class="directive-icon">✦</span> App >80%: Economy boosts +3, but Approval decays faster.</div>`);
      if (gs.bars.stateAuthority >= 80) lines.push(`<div class="directive-line directive-bad"><span class="directive-icon">✦</span> Auth >80%: Heavy hand magnifies Approval penalties.</div>`);
      if (gs.bars.partyLoyalty >= 80) lines.push(`<div class="directive-line directive-good"><span class="directive-icon">✦</span> Party >80%: Scandal mgmt easier, but costs steep capital.</div>`);
      if (gs.bars.stateAuthority < 30) lines.push(`<div class="directive-line directive-bad"><span class="directive-icon">✦</span> Auth <30: Bleeding 1 Party Loyalty/turn.</div>`);

      if (lines.length > 0) {
        hud.innerHTML = lines.join('');
        hud.style.display = 'flex';
      } else {
        hud.style.display = 'none';
      }
    }

    function renderNextCard() {
      updateDirectivesHUD();
      const { card, topic } = TheOvalCore.drawCard(gs);
      renderCard(card, topic);

      // Low Party Loyalty can lock two options.
      const cards = Array.from(document.querySelectorAll('.choice-card'));
      const locked = TheOvalCore.partyLock(gs, cards.length);
      locked.forEach(i => {
        cards[i].disabled = true;
        cards[i].style.pointerEvents = 'none'; // how tools/sim/oval.js knows the option is closed
        cards[i].classList.add('locked');
        const note = document.createElement('span');
        note.className = 'choice-lock';
        note.textContent = '🔒 Labeled Disloyal. Blocked by Party.';
        cards[i].appendChild(note);
      });
      if (locked.length) showNotif('⚠ Warning: Low Party Loyalty restricted your options.');
    }

    // ═══════════════════════════════════════════════════════════
    // END SCREEN
    // ═══════════════════════════════════════════════════════════
    function showEndScreen(choiceOverride) {
      document.getElementById('app').style.display = 'none';
      window.scrollTo(0, 0);
      const end = document.getElementById('end-screen');
      end.style.display = 'block';
      const ending = TheOvalCore.resolveEnding(gs, choiceOverride);
      sendStat({ event: 'oval_end', ending: ending.title, turn: gs.turn, minutes: (Date.now() - runStartedAt) / 60000 });
      const axes = TheOvalCore.moralAxes(gs);
      const summary = TheOvalCore.runSummary(gs);
      // Same good/bad reading as the result flash after each choice.
      const changeHtml = applied => Object.entries(applied).map(([k, d]) => {
        const good = (k === 'approval' || k === 'party' || k === 'eco' || k === 'energy') ? d > 0 : d < 0;
        return `<span class="${good ? 'good' : 'bad'}">${BAR_LABELS[k]} ${d > 0 ? '+' : ''}${d}</span>`;
      }).join('');
      end.innerHTML = `
    <div class="end-header">
      <span class="end-seal">${ending.emoji}</span>
      <div class="end-title">${ending.title}</div>
      <div class="end-tagline">"${ending.tagline}"</div>
    </div>
    <div class="end-narrative">${ending.narrative}</div>
    <div class="end-profile">${ending.profile}</div>
    <div class="section-label" style="animation:endReveal .6s .22s ease both">Moral Profile</div>
    <div class="axes-grid">${axes.map(a => `<div class="axis-row"><div class="axis-labels"><span>${a.left}</span><span>${a.right}</span></div><div class="axis-track"><div class="axis-marker" id="ax-${a.id}" style="left:50%"></div></div></div>`).join('')}</div>
    <div class="defining-wrap"><div class="section-label">Turning Points</div><div class="defining-list">${summary.turningPoints.map(d => `<div class="defining-item"><span class="defining-turn">Turn ${d.turn}</span><strong>${d.topic} · ${d.card}</strong><br>"${d.choice}"<div class="defining-changes">${changeHtml(d.applied)}</div></div>`).join('') || '<div class="defining-item">No choice moved the bars this run.</div>'}</div></div>
    <div class="defining-wrap"><div class="section-label">Story Arcs Met</div><div class="arc-list">${summary.arcs.map(a => `<div class="defining-item">${a.name}${a.completed ? '' : ' <em>Unfinished</em>'}</div>`).join('') || '<div class="defining-item">No story arc this run.</div>'}</div></div>
    <div class="end-btns">
      <button class="end-btn" onclick="restartGame()">Play Again</button>
      <button class="end-btn" style="border-color: #6fbcf0; color: #6fbcf0;" onclick="mockMintNFT()">💠 Mint Legacy NFT (demo)</button>
      <button class="end-btn" onclick="showGallery()">Gallery</button>
      <button class="end-btn" style="border-color: #1DA1F2; color: #1DA1F2;" onclick="shareToX()">🐦 Share on X</button>
    </div>`;
      // Animate axis markers after brief delay
      setTimeout(() => {
        axes.forEach(a => {
          const el = document.getElementById('ax-' + a.id);
          if (el) el.style.left = a.pct + '%';
        });
      }, 400);
    }

    // ═══════════════════════════════════════════════════════════
    // GALLERY
    // ═══════════════════════════════════════════════════════════
    function showGallery() {
      const app = document.getElementById('app');
      const end = document.getElementById('end-screen');

      // Detect where we came from with computed styles for robustness
      const title = document.getElementById('title-screen');
      const titleDisp = window.getComputedStyle(title).display;
      const endDisp = window.getComputedStyle(end).display;

      if (titleDisp !== 'none') galleryLastScreen = 'title-screen';
      else if (endDisp !== 'none') galleryLastScreen = 'end-screen';

      app.style.display = 'none';
      end.style.display = 'none';

      const gal = document.getElementById('gallery');
      gal.style.display = 'block';
      const totalCards = Object.values(CARDS).reduce((s, a) => s + a.length, 0);

      let galleryContent = `
        <button class="gallery-back" onclick="backFromGallery()">← Return</button>
        <div class="gallery-title">🔓 The Oval Archives</div>
        
        <div class="gallery-section">
          <div class="gallery-section-title">Endings (${ENDINGS.length})</div>
          <div class="gallery-grid" style="grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));">
            ${ENDINGS.map(e => `
              <div class="gallery-card">
                <div class="gallery-card-title">${e.emoji} ${e.title}</div>
                <div class="gallery-card-tag">${e.profile}</div>
                <div class="gallery-card-desc" style="font-size: 0.8rem; margin: 8px 0; color: var(--text-mid);">
                  <i>"${e.tagline}"</i><br><br>
                  <span style="color: var(--text);">${e.narrative}</span>
                </div>
              </div>
            `).join('')}
          </div>
        </div>

        <div class="gallery-section">
          <div class="gallery-section-title">Story Arcs (${ARCS.length})</div>
          <div class="gallery-grid" style="grid-template-columns: 1fr;">
            ${ARCS.map(a => `
              <div class="gallery-card">
                <div class="gallery-card-title">${a.name}</div>
                <div class="gallery-card-tag">${a.acts.length}-act arc</div>
                <div class="gallery-card-desc" style="font-size: 0.8rem; margin: 8px 0;">
                  <strong>Trigger Condition:</strong> ${a.id === 'convergence_route' ? 'From turn 6: Interstellar Tension above 80% for 3 turns (or 98%)' : a.id === 'the_scandal' ? 'Party Loyalty < 30%' : a.id === 'revolution' ? 'State Authority below 30% for 3 turns (or below 25%) while Approval is under 55%, or after turn 10, Approval below 10% for 3 turns' : a.id === 'legacy' ? 'The last turn of the run (20, 30 or 40)' : '—'}
                </div>
                <div style="font-size: 0.75rem; color: var(--text-mid); display: flex; flex-direction: column; gap: 12px;">
                  ${a.acts.map(raw => TheOvalCore.resolveAct(raw, gs)).map((act, i) => `
                    <div style="border-left: 2px solid var(--line); padding-left: 10px;">
                      <strong style="color:var(--gold); font-size: 0.85rem;">Act ${i+1}: ${act.title}</strong><br>
                      <i style="color:var(--text);">${act.body}</i>
                      <div style="margin-top: 6px; display: flex; flex-direction: column; gap: 4px;">
                        ${act.choices.map(ch => `
                          <div style="background: rgba(0,0,0,0.2); padding: 4px; border-radius: 4px;">
                            <span style="color:var(--accent);">• ${ch.text}</span><br>
                            <span style="color:var(--text-dim);">↳ ${ch.outcome}</span>
                          </div>
                        `).join('')}
                      </div>
                    </div>
                  `).join('')}
                </div>
              </div>
            `).join('')}
          </div>
        </div>

        <div class="gallery-section">
          <div class="gallery-section-title">Classified Decision Files (${totalCards})</div>
          <div class="gallery-grid" style="grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));">
            ${Object.entries(CARDS).map(([topic, cards]) => cards.map(c => `
              <div class="gallery-card">
                <div class="gallery-card-tag">${topic.toUpperCase()}</div>
                <div class="gallery-card-title" style="font-size: 0.95rem;">${c.title}</div>
                <div class="gallery-card-desc" style="font-size: 0.8rem; margin: 8px 0; font-style: italic; color: var(--text);">${c.body}</div>
                <div style="font-size: 0.75rem; color: var(--accent); display: flex; flex-direction: column; gap: 6px;">
                  ${c.choices.map(ch => `
                    <div style="background: rgba(0,0,0,0.2); padding: 4px; border-radius: 4px;">
                      <span>• ${ch.text}</span><br>
                      <span style="color:var(--text-dim);">↳ ${ch.outcome}</span>
                    </div>
                  `).join('')}
                </div>
              </div>
            `).join('')).join('')}
          </div>
        </div>
      `;

      gal.innerHTML = galleryContent;
    }

    function backFromGallery() {
      document.getElementById('gallery').style.display = 'none';
      const app = document.getElementById('app');
      const end = document.getElementById('end-screen');
      
      if (galleryLastScreen === 'title-screen') {
        app.style.display = 'block';
        document.getElementById('title-screen').style.display = 'flex';
      } else if (galleryLastScreen === 'end-screen') {
        end.style.display = 'block';
      }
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
    // Messages stack, so a crisis warning is never hidden by the next message.
    function showNotif(msg) {
      const warning = msg.startsWith('⚠');
      const note = document.createElement('div');
      note.className = 'notif' + (warning ? ' warn' : '');
      note.textContent = msg;
      document.getElementById('notif').appendChild(note);
      setTimeout(() => note.remove(), warning ? 6000 : 3500);
    }

    // ═══════════════════════════════════════════════════════════
    // CHEAT CODE
    // ═══════════════════════════════════════════════════════════
    document.addEventListener('keydown', e => {
      if (e.key.toLowerCase() === 'f' && e.target !== document.getElementById('cheat-input')) {
        const inp = document.getElementById('cheat-input');
        inp.classList.add('show'); inp.focus(); e.preventDefault();
      }
      if (e.key === 'Escape') document.getElementById('cheat-input').classList.remove('show');
    });

    function handleCheat(e) {
      if (e.key === 'Enter') {
        const v = e.target.value.trim().toUpperCase();
        e.target.value = '';
        e.target.classList.remove('show');
        if (v === 'FULLUNLOCK') { showGallery(); showNotif('🔓 Gallery Unlocked'); }
        else showNotif('Unknown code: ' + v);
      }
    }

    // ═══════════════════════════════════════════════════════════
    // GAME FLOW
    // ═══════════════════════════════════════════════════════════
    // Anonymous play counters (no name or id is sent): see feedback.html#privacy.
    // Without the online server (file:// or a static copy) nothing is sent.
    let runStartedAt = 0;
    function sendStat(body) {
      if (typeof fetch !== 'function' || !/^https?:$/.test(location.protocol)) return;
      fetch('api/stats', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), keepalive: true })
        .catch(() => {});
    }

    // First-game tips (app/tips.js); shown once each, skipped when tips.js is not loaded.
    function tip(id) {
      if (window.TheOvalTips) window.TheOvalTips.show(id);
    }

    // turns: 20, 30 or 40 (the default, the full story).
    function startGame(mode, turns) {
      if (mode !== 'normal') return;
      initState(turns);
      runStartedAt = Date.now();
      sendStat({ event: 'oval_start', turns: gs.maxTurns });
      document.body.classList.add('in-game');
      document.getElementById('title-screen').style.display = 'none';
      const gs_screen = document.getElementById('game-screen');
      gs_screen.style.display = 'block';
      document.getElementById('hud').style.display = '';
      window.scrollTo(0, 0);
      updateHUD(false);
      renderNextCard();
      tip('solo-bars');
      tip('solo-card');
    }

    function restartGame() {
      document.body.classList.remove('in-game');
      document.getElementById('game-screen').style.display = 'none';
      document.getElementById('end-screen').style.display = 'none';
      document.getElementById('gallery').style.display = 'none';
      document.getElementById('app').style.display = 'block';
      document.getElementById('title-screen').style.display = 'flex';
      window.scrollTo(0, 0);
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

    // SHARE TO X (TWITTER) LOGIC
    function shareToX() {
      const approval = gs.bars.publicApproval;
      const economy = gs.bars.economicState;
      const text = `I just ruled The Oval space station with an Approval Rating of ${approval}% and an Economy score of ${economy}%. Do you have what it takes to survive the @EveFrontier universe? Try my dApp now! #TheOval #SUI`;
      const url = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
      window.open(url, '_blank');
    }

    initState();
    if (Art) {
      document.querySelectorAll('[data-emblem]').forEach(el => { el.innerHTML = Art.emblem(); });
      document.getElementById('title-window').innerHTML = Art.windowScene({ hostile: 2, traders: 3, lights: 48, lamps: 10 });
    }
