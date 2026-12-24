/* =========================================================
   Stacklines — script.js
   Vanilla JS, geen dependencies. Doet drie dingen:
   1. Fade-in van secties bij scrollen (IntersectionObserver)
   2. Sticky-header krijgt schaduw zodra je scrolt
   3. Mobiel menu open/dicht + contactformulier dat mailto: opent
   ========================================================= */

(function () {
  'use strict';

  /* ---- 1. Scroll-animaties ---------------------------------- */
  const reveals = document.querySelectorAll('.reveal');

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
    );
    reveals.forEach((el) => observer.observe(el));
  } else {
    // Oudere browsers: gewoon meteen tonen
    reveals.forEach((el) => el.classList.add('visible'));
  }

  /* ---- 1b. Slinger per sectie tekent zich bij in beeld -----
     Toggle i.p.v. eenmalig: scroll je weg → ont-tekent zich,
     scroll je terug → tekent opnieuw. Geeft een "leeft mee"-gevoel. */
  const sectionWaves = document.querySelectorAll('.section-wave');
  if (sectionWaves.length && 'IntersectionObserver' in window) {
    const waveObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          entry.target.classList.toggle('drawn', entry.isIntersecting);
        });
      },
      { threshold: 0.3 }
    );
    sectionWaves.forEach((w) => waveObserver.observe(w));
  } else {
    // Fallback: meteen getekend tonen
    sectionWaves.forEach((w) => w.classList.add('drawn'));
  }

  /* ---- 2. Header frosted state bij scrollen ----------------- */
  const header = document.querySelector('.site-header');
  const onScroll = () => {
    if (window.scrollY > 8) header.classList.add('scrolled');
    else header.classList.remove('scrolled');
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---- 3. (verwijderd) Mobiel hamburger-menu ----------------
     Op mobiel dient de flow-rail (sectie 4) als navigatie; het hamburger-menu is
     daarom verwijderd. */

  /* ---- 4. Sticky flow-rail (links) -------------------------- */
  // Bepaalt welke sectie nu in beeld is en zet die node "actief".
  // Daarnaast: groei van de progress-fill langs de rail-track, en
  // licht/donker omschakelen wanneer de contact-sectie zichtbaar wordt.
  const rail = document.querySelector('.flow-rail');
  if (rail) {
    const railLinks = rail.querySelectorAll('a[data-section]');
    const sections = Array.from(railLinks)
      .map((a) => document.getElementById(a.dataset.section))
      .filter(Boolean);
    const homeLink = rail.querySelector('a.rail-home');   // "naar boven"-bolletje (geen sectie)

    const setActive = (id) => {
      const idx = Array.from(railLinks).findIndex((a) => a.dataset.section === id);
      railLinks.forEach((a, i) => {
        a.classList.toggle('active', i === idx);
        // Alle dots boven de actieve markeren we als "passed" (oranje gevuld)
        a.classList.toggle('passed', idx >= 0 && i < idx);
      });
    };

    // Welke sectie zit "het meest in het midden" van het scherm?
    const updateRail = () => {
      const mid = window.scrollY + window.innerHeight / 2;
      let current = null;
      for (const s of sections) {
        if (s.offsetTop <= mid) current = s;
      }
      if (current) setActive(current.id);
      else railLinks.forEach((a) => a.classList.remove('active', 'passed'));

      // Het "naar boven"-bolletje gedraagt zich als de sectie-dots: actief (gevuld)
      // bovenaan de pagina, "passed" (oranje gevuld) zodra je naar beneden scrolt.
      if (homeLink) {
        const atTop = window.scrollY <= 30;
        homeLink.classList.toggle('active', atTop);
        homeLink.classList.toggle('passed', !atTop);
      }

      // Progress fill langs de rail: één "stop" per bolletje. Het naar-boven-bolletje
      // bovenaan = stop op de pagina-top (0), daarna elke sectie-top. De fill bereikt
      // bolletje i (= i/(N-1) van de track) zodra die sectie actief wordt, zodat de
      // oranje lijn precies met de dots meeloopt (i.p.v. één bolletje achter te lopen
      // sinds we het naar-boven-bolletje toevoegden).
      const stops = homeLink
        ? [0].concat(sections.map((s) => s.offsetTop))
        : sections.map((s) => s.offsetTop);
      const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      let progress;
      if (window.scrollY >= maxScroll - 4) {
        progress = 1; // forceer vol bij de bodem (mid kan het einde nooit voorbij)
      } else {
        let seg = 0;
        for (let i = 0; i < stops.length; i++) {
          if (stops[i] <= mid) seg = i;
        }
        let frac = 0;
        if (seg < stops.length - 1) {
          const len = stops[seg + 1] - stops[seg];
          frac = len > 0 ? Math.max(0, Math.min(1, (mid - stops[seg]) / len)) : 0;
        }
        progress = stops.length > 1 ? (seg + frac) / (stops.length - 1) : 0;
      }
      rail.style.setProperty('--rail-progress', progress.toFixed(3));

      // Donker/licht: switch zodra contact-sectie het midden bereikt
      const contact = document.getElementById('contact');
      if (contact) {
        const onDark = contact.offsetTop <= mid;
        rail.classList.toggle('on-dark', onDark);
      }
    };

    let ticking = false;
    window.addEventListener('scroll', () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => { updateRail(); ticking = false; });
    }, { passive: true });
    window.addEventListener('resize', updateRail);
    updateRail();

    // Mobiel: alle bolletjes (incl. het "naar boven"-bolletje) gedragen zich gelijk.
    // Vasthouden toont het label (.holding). Sleep je omhoog/omlaag langs de rail, dan
    // "scrubt" 'ie: het label van het bolletje onder je vinger verschijnt en de pagina
    // scrollt live mee naar dat doel. Een gewone tap scrolt soepel naar dat doel.
    const allLinks = Array.from(rail.querySelectorAll('a'));  // sectie-dots + naar-boven
    const clearHold = () => allLinks.forEach((a) => a.classList.remove('holding'));
    let scrubbing = false;
    let moved = false;

    // Toon (alleen) het label van link a; geeft true als het een ander bolletje was.
    const showDot = (a) => {
      if (!a || a.classList.contains('holding')) return false;
      clearHold();
      a.classList.add('holding');
      return true;
    };
    // Welk bolletje zit het dichtst bij verticale positie y? (rail is fixed → dots
    // blijven op hun plek tijdens het scrollen, dus clientY volstaat.)
    const dotAtY = (y) => {
      let best = null, bestDist = Infinity;
      allLinks.forEach((a) => {
        const r = a.getBoundingClientRect();
        const dist = Math.abs((r.top + r.height / 2) - y);
        if (dist < bestDist) { bestDist = dist; best = a; }
      });
      return best;
    };
    // Scroll naar het doel van een rail-link: de sectie, of (het naar-boven-bolletje,
    // dat geen data-section heeft) helemaal naar boven.
    const scrollToLink = (a, smooth) => {
      const behavior = smooth ? 'smooth' : 'auto';
      const sec = a.dataset.section ? document.getElementById(a.dataset.section) : null;
      if (sec) sec.scrollIntoView({ behavior, block: 'start' });
      else window.scrollTo({ top: 0, behavior });
    };

    allLinks.forEach((a) => {
      // Native link-drag uit: anders start ingedrukt-houden + slepen een "sleep de
      // snelkoppeling"-actie i.p.v. ons scrubben.
      a.setAttribute('draggable', 'false');
      a.addEventListener('dragstart', (e) => e.preventDefault());
      a.addEventListener('pointerdown', () => { scrubbing = true; moved = false; showDot(a); });
      a.addEventListener('click', (e) => {
        e.preventDefault();                 // wij sturen het scrollen zelf aan
        if (!moved) scrollToLink(a, true);  // na een sleep niet alsnog navigeren
      });
    });

    window.addEventListener('pointermove', (e) => {
      if (!scrubbing) return;
      const a = dotAtY(e.clientY);
      if (showDot(a)) { moved = true; scrollToLink(a, false); }  // direct, volgt de vinger
    }, { passive: true });

    const endScrub = () => { scrubbing = false; clearHold(); };
    window.addEventListener('pointerup', endScrub);
    window.addEventListener('pointercancel', endScrub);
  }

  /* ---- 5. Jaartal in footer --------------------------------- */
  const yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  /* ---- 5b. "Terug naar boven"-link ---------------------------
     De link wijst naar #top (de sticky header). Browsers
     scrollen daar niet naartoe omdat een sticky element vanuit
     hun perspectief "al in beeld" is. Daarom expliciet via JS. */
  // (.rail-home wordt al door de rail-logica in sectie 4 afgehandeld → hier uitsluiten.)
  document.querySelectorAll('a[href="#top"]:not(.rail-home)').forEach((link) => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  });

  /* ---- 6. Contactformulier → verstuurt via Web3Forms -------- */
  const form = document.getElementById('contact-form');
  if (form) {
    // Gratis access-key via https://web3forms.com (mail komt binnen op info@stacklines.nl).
    // Vervang de placeholder hieronder door je eigen key.
    const WEB3FORMS_KEY = '5fb52d0d-4892-43e2-85d7-72af245354d0';

    const note = form.querySelector('.form-note');
    const submitBtn = form.querySelector('button[type="submit"]');
    const setNote = (text) => { if (note) note.textContent = text; };

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const data = new FormData(form);
      const name = (data.get('name') || '').toString().trim();
      const email = (data.get('email') || '').toString().trim();
      const message = (data.get('message') || '').toString().trim();

      if (!name || !email || !message) {
        setNote('Vul alle velden in.');
        return;
      }

      // hCaptcha moet opgelost zijn (het verborgen veld wordt door de widget gevuld)
      const captcha = (data.get('h-captcha-response') || '').toString();
      if (!captcha) {
        setNote('Bevestig even dat je geen robot bent via de spam-check hierboven.');
        return;
      }

      // Knop in laad-stand zetten
      const btnLabel = submitBtn ? submitBtn.textContent : '';
      if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = 'Versturen…'; }
      setNote('Versturen…');

      // Alle velden (incl. honeypot) meesturen, plus Web3Forms-parameters
      const payload = Object.fromEntries(data.entries());
      payload.access_key = WEB3FORMS_KEY;
      payload.subject = `Bericht via stacklines.nl van ${name}`;
      payload.from_name = 'Stacklines website';

      try {
        const res = await fetch('https://api.web3forms.com/submit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify(payload),
        });
        const result = await res.json().catch(() => ({}));

        if (res.ok && result.success) {
          form.reset();
          setNote('Bedankt! Je bericht is verstuurd, ik neem snel contact op.');
        } else {
          setNote('Er ging iets mis. Mail me gerust direct op info@stacklines.nl.');
        }
      } catch (err) {
        setNote('Er ging iets mis. Mail me gerust direct op info@stacklines.nl.');
      } finally {
        if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = btnLabel; }
      }
    });
  }

  /* ---- 7. Mobiele "slang": scroll-gestuurde golf ---------------
     De golf loopt STRAK met de scroll mee (geen vertraging, dus niet "los" van de
     achtergrond) en staat stil als je stopt. Primair via een scroll-driven CSS-animatie
     die op de compositor draait (zie style.css) → nul lag, geen schokken. JS zet alleen
     --snake-iters zodat de golf precies 1:1 met de scroll meeloopt, ongeacht hoe lang de
     pagina is, en biedt een fallback voor browsers zonder scroll-driven animaties. */
  const snakeMove = document.querySelector('.snake-move');
  if (snakeMove) {
    // CRAWL = verhouding golf-beweging : scroll. 1.0 = exact 1:1 (strak meelopen, geen
    // parallax). >1.0 zou de golf de content laten overtreffen (kruipt zichtbaar vooruit),
    // maar dat oogt al snel "los"; daarom hier strak op 1.0.
    const CRAWL = 1.0;
    const setIters = () => {
      const vh = window.innerHeight || 1;
      const docH = document.documentElement.scrollHeight || vh;
      // Aantal golfperiodes voor 1:1: per periode beweegt de golf vh/2 px op het scherm,
      // dus over de hele scroll (docH - vh) zijn er 2*(docH-vh)/vh periodes nodig.
      const glued = (2 * Math.max(docH - vh, vh)) / vh;
      const iters = Math.max(4, Math.round(glued * CRAWL));
      document.documentElement.style.setProperty('--snake-iters', String(iters));
      return iters;
    };
    let iters = setIters();
    window.addEventListener('resize', () => { iters = setIters(); }, { passive: true });
    window.addEventListener('load', () => { iters = setIters(); });

    // Fallback voor browsers zonder scroll-driven CSS-animaties: zelfde 1:1-koppeling,
    // maar via JS (kan op die browsers iets minder soepel zijn; modern mobiel ondersteunt
    // scroll-driven animaties wel en gebruikt dus de CSS-route hierboven).
    const hasScrollTimeline = window.CSS && CSS.supports && CSS.supports('animation-timeline', 'scroll()');
    if (!hasScrollTimeline) {
      const reduceMq = window.matchMedia('(prefers-reduced-motion: reduce)');
      let ticking = false;
      const draw = () => {
        ticking = false;
        if (reduceMq.matches) return;
        const vh = window.innerHeight || 1;
        const maxScroll = Math.max(document.documentElement.scrollHeight - vh, 1);
        // Fase binnen één periode (0..1), dan omzetten naar px: één periode = vh/2 op scherm.
        const phase = ((((window.scrollY / maxScroll) * iters) % 1) + 1) % 1;
        const px = phase * (vh / 2);
        snakeMove.style.transform = `translate3d(0, ${-px}px, 0)`;
      };
      window.addEventListener('scroll', () => {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(draw);
      }, { passive: true });
      draw();
    }
  }

  /* ---- 8. Postvak-assistent (hero-demo) ---------------------
     Een doorlopende chat-thread: per scenario wordt een vraag getypt, "gedacht"
     en een antwoordkaart getoond. De berichten blijven staan en het venster
     scrollt mee omlaag (zoals een echte chat); na het laatste scenario (zie
     SCENARIOS) begint de thread schoon opnieuw. Scenario's: mail zoeken,
     samenvatten, concept schrijven, openstaande facturen, afspraak inplannen.
     Skelet staat in de hero (.sl-thread), kaarten worden hier opgebouwd,
     styling in style.css. */
  const SPEED = { type: 34, start: 650, afterType: 550, think: 1500, hold: 4200 };

  const MARK = '<svg width="22" height="22" viewBox="8 8 48 48" fill="none" stroke="#f97316"><path d="M45 15H22Q15 15 15 22V25Q15 32 22 32H42Q49 32 49 39V42Q49 49 42 49H19" stroke-width="4.5" stroke-linecap="round"/><g fill="#f97316" stroke="none"><circle cx="47" cy="15" r="6"/><circle cx="17" cy="49" r="6"/></g><circle cx="32" cy="32" r="5" fill="#2a1612" stroke-width="3.5"/></svg>';

  // "Denkt"-balkje; label verschilt per scenario (zie scene.think).
  const thinking = (label) =>
    '<div class="sl-reply"><div class="sl-reply__mark">' + MARK + '</div>' +
      '<div class="sl-thinking">' + label +
        '<span class="sl-thinking__dots"><i></i><i></i><i></i></span>' +
      '</div>' +
    '</div>';

  // Wrapper rond elk antwoord: AI-merkje links, inhoud rechts.
  const reply = (inner) =>
    '<div class="sl-reply"><div class="sl-reply__mark">' + MARK + '</div>' +
    '<div class="sl-answer">' + inner + '</div></div>';

  // De demo loopt door deze scenario's heen (vraag wordt getypt, dan dit antwoord).
  // Het venster heeft een vaste hoogte (style.css, .sl-assistant__body min-height);
  // de mailkaart hieronder is de hoogste staat. Houd nieuwe kaarten daaronder.
  const SCENARIOS = [
    // 1. Mail zoeken
    { query: 'Zoek de mail van Van der Berg over de offerte', think: 'Even zoeken in je mailbox', result: reply(
      '<div class="sl-email__lead">Gevonden, dit lijkt de mail die je zoekt:</div>' +
      '<div class="sl-email__card">' +
        '<div class="sl-email__inner">' +
          '<div class="sl-email__top">' +
            '<div class="sl-email__avatar">V</div>' +
            '<div class="sl-email__from"><div class="sl-email__name">Van der Berg Installatie</div><div class="sl-email__meta">aan jou · offerte</div></div>' +
            '<div class="sl-email__date">12-06-2026</div>' +
          '</div>' +
          '<div class="sl-email__subject">Offerte verbouwing, definitieve versie</div>' +
          '<div class="sl-email__snippet">Hoi, bijgaand de definitieve offerte. De prijs is iets aangepast na ons gesprek, de rest staat in de bijlage…</div>' +
          '<div class="sl-email__attach">' +
            '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#c2592a" stroke-width="2"><path d="M21.44 11.05 12.25 20.24a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/></svg>' +
            'Offerte-2451.pdf' +
          '</div>' +
        '</div>' +
        '<div class="sl-email__actions">' +
          '<div class="sl-email__action sl-email__action--primary">Openen</div>' +
          '<div class="sl-email__action">Samenvatten</div>' +
        '</div>' +
      '</div>'
    ) },

    // 2. Mails samenvatten
    { query: 'Vat de mailwisseling met Van der Berg samen', think: 'Even je mailbox doorlezen', result: reply(
      '<div class="sl-email__lead">Samenvatting van 6 mails:</div>' +
      '<div class="sl-email__card"><div class="sl-email__inner">' +
        '<ul class="sl-sum">' +
          '<li>De offerte is na het gesprek met 4% verlaagd.</li>' +
          '<li>De oplevering staat gepland in week 28.</li>' +
          '<li>Ze wachten nog op jouw akkoord op de planning.</li>' +
        '</ul>' +
        '<div class="sl-flag"><strong>Actiepunt</strong>Bevestig de planning vóór vrijdag.</div>' +
      '</div></div>'
    ) },

    // 3. Concept-antwoord schrijven
    { query: 'Schrijf een nette reactie op de offerte', think: 'Even een concept opstellen', result: reply(
      '<div class="sl-email__lead">Concept klaar om te versturen:</div>' +
      '<div class="sl-email__card">' +
        '<div class="sl-email__inner">' +
          '<div class="sl-draft__row"><span>Aan</span>Van der Berg Installatie</div>' +
          '<div class="sl-draft__row"><span>Onderwerp</span>Re: Offerte verbouwing</div>' +
          '<div class="sl-draft__body">Beste, dank voor de aangepaste offerte. Het voorstel ziet er goed uit en ik ga akkoord met de planning in week 28. Laten we volgende week de laatste details doornemen.</div>' +
        '</div>' +
        '<div class="sl-email__actions">' +
          '<div class="sl-email__action sl-email__action--primary">Verzenden</div>' +
          '<div class="sl-email__action">Aanpassen</div>' +
        '</div>' +
      '</div>'
    ) },

    // 4. Openstaande facturen
    { query: 'Welke facturen staan nog open?', think: 'Even zoeken in je boekhoudsysteem', result: reply(
      '<div class="sl-email__lead">3 openstaande facturen:</div>' +
      '<div class="sl-email__card"><div class="sl-email__inner">' +
        '<div class="sl-rows">' +
          '<div class="sl-row"><div class="sl-row__main"><div class="sl-row__name">Van der Berg Installatie</div><div class="sl-row__sub">F-2451 · 8 dagen over tijd</div></div><div class="sl-row__amt">€ 1.840</div></div>' +
          '<div class="sl-row"><div class="sl-row__main"><div class="sl-row__name">Jansen Advies</div><div class="sl-row__sub">F-2462 · vervalt morgen</div></div><div class="sl-row__amt">€ 620</div></div>' +
          '<div class="sl-row"><div class="sl-row__main"><div class="sl-row__name">De Wit Bouw</div><div class="sl-row__sub">F-2470 · loopt nog</div></div><div class="sl-row__amt">€ 2.310</div></div>' +
        '</div>' +
        '<div class="sl-total"><span>Totaal openstaand</span><strong>€ 4.770</strong></div>' +
      '</div></div>'
    ) },

    // 5. Afspraak inplannen
    { query: 'Plan een belafspraak volgende week', think: 'Even de agenda checken', result: reply(
      '<div class="sl-email__lead">Voorgesteld moment, vrij voor jullie allebei:</div>' +
      '<div class="sl-email__card">' +
        '<div class="sl-email__inner">' +
          '<div class="sl-slot">' +
            '<div class="sl-slot__date"><div class="sl-slot__day">DI</div><div class="sl-slot__num">23</div></div>' +
            '<div class="sl-slot__info"><div class="sl-slot__title">Belafspraak Van der Berg</div><div class="sl-slot__time">dinsdag 23 juni · 10:00 tot 10:30</div></div>' +
          '</div>' +
        '</div>' +
        '<div class="sl-email__actions">' +
          '<div class="sl-email__action sl-email__action--primary">Inplannen</div>' +
          '<div class="sl-email__action">Ander moment</div>' +
        '</div>' +
      '</div>'
    ) },
  ];

  const assistant = document.querySelector('[data-sl-assistant]');
  if (assistant) {
    const body = assistant.querySelector('.sl-assistant__body');
    const thread = assistant.querySelector('[data-sl-thread]');

    if (body && thread) {
      const wait = (ms) => new Promise((res) => setTimeout(res, ms));
      // Houd de laatste berichten in beeld terwijl de thread groeit.
      const scrollDown = () => body.scrollTo({ top: body.scrollHeight, behavior: 'smooth' });

      // Lege gebruikersbubbel met knipperende caret; geeft de bubbel terug.
      const addUserMsg = () => {
        const el = document.createElement('div');
        el.className = 'sl-msg sl-msg--user';
        el.innerHTML =
          '<div class="sl-bubble"><span class="sl-typed"></span><span class="sl-caret"></span></div>' +
          '<div class="sl-avatar sl-avatar--you">JIJ</div>';
        thread.appendChild(el);
        return el;
      };

      // AI-antwoord uit een HTML-string toevoegen; geeft het element terug.
      const addReply = (html) => {
        const tmp = document.createElement('div');
        tmp.innerHTML = html;
        const el = tmp.firstElementChild;
        thread.appendChild(el);
        return el;
      };

      let idx = 0;
      (async function loop() {
        // eslint-disable-next-line no-constant-condition
        while (true) {
          const scene = SCENARIOS[idx];
          const q = scene.query;

          // Nieuwe ronde: thread schoonvegen en opnieuw beginnen.
          if (idx === 0) thread.innerHTML = '';
          await wait(SPEED.start);

          // 1. Vraag typen in een nieuwe gebruikersbubbel.
          const userEl = addUserMsg();
          const typedEl = userEl.querySelector('.sl-typed');
          const caretEl = userEl.querySelector('.sl-caret');
          scrollDown();
          for (let c = 1; c <= q.length; c++) {
            typedEl.textContent = q.slice(0, c);
            if (c % 4 === 0) scrollDown();
            await wait(SPEED.type);
          }
          if (caretEl) caretEl.remove();
          await wait(SPEED.afterType);

          // 2. "Denkt" even.
          const thinkEl = addReply(thinking(scene.think || 'Even zoeken in je mailbox'));
          scrollDown();
          await wait(SPEED.think);

          // 3. Antwoordkaart vervangt het denk-balkje.
          thinkEl.outerHTML = scene.result;
          scrollDown();
          await wait(SPEED.hold);

          idx = (idx + 1) % SCENARIOS.length;
        }
      })();
    }
  }

  /* ---- 9. Ticket-dashboard-demo (statistieken) -------------
     Cijfers tellen op en de balken groeien aan zodra de slide in beeld komt
     (de carrousel stuurt hiervoor een 'sl:show'-event, zie sectie 11). */
  const dash = document.querySelector('[data-sl-dash]');
  if (dash) {
    const countUp = (el) => {
      const target = parseInt(el.dataset.count, 10) || 0;
      const suffix = el.dataset.suffix || '';
      const dur = 1000;
      let started = null;
      el.textContent = '0' + suffix;
      const tick = (now) => {
        if (started === null) started = now;
        const p = Math.min(1, (now - started) / dur);
        const eased = 1 - Math.pow(1 - p, 3);
        el.textContent = Math.round(target * eased) + suffix;
        if (p < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    };

    const prefersReduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const animate = () => {
      if (prefersReduce) {
        // Geen beweging: meteen de eindwaarden tonen.
        dash.querySelectorAll('.sl-kpi__num').forEach((el) => {
          el.textContent = (parseInt(el.dataset.count, 10) || 0) + (el.dataset.suffix || '');
        });
        dash.querySelectorAll('[data-w]').forEach((f) => { f.style.width = f.dataset.w; });
        return;
      }
      dash.querySelectorAll('.sl-kpi__num').forEach(countUp);
      // balken + de afhandeling-splitsing groeien aan (alles met data-w)
      dash.querySelectorAll('[data-w]').forEach((f, i) => {
        f.style.width = '0';
        // korte stagger zodat ze na elkaar aangroeien
        setTimeout(() => { f.style.width = f.dataset.w; }, 180 + i * 100);
      });
    };

    const slide = dash.closest('.sl-slide');
    if (slide) slide.addEventListener('sl:show', animate);
    // Als deze slide al actief is bij laden, meteen animeren.
    if (slide && slide.classList.contains('is-active')) animate();
  }

  /* ---- 10. Live activiteiten-log ---------------------------
     Regels tikken vanzelf binnen (bezig -> vinkje) en scrollen mee. */
  const logEl = document.querySelector('[data-sl-log]');
  if (logEl) {
    const wait = (ms) => new Promise((res) => setTimeout(res, ms));
    const logBody = logEl.closest('.sl-assistant__body');
    const ACTIONS = [
      'Factuur ontvangen en geboekt',
      'Ticket geclassificeerd',
      'Antwoord voorgesteld',
      'Overzicht naar klant gemaild',
      'Bestelling verwerkt',
      'Betaling afgeletterd',
      'Bonnetje uitgelezen',
      'Gegevens bijgewerkt',
    ];
    const pad = (n) => String(n).padStart(2, '0');
    const fmt = (m) => pad(Math.floor(m / 60) % 24) + ':' + pad(m % 60);
    const scroll = () => { if (logBody) logBody.scrollTo({ top: logBody.scrollHeight, behavior: 'smooth' }); };

    let mins = 9 * 60 + 14;
    let ai = 0;
    (async function loop() {
      // eslint-disable-next-line no-constant-condition
      while (true) {
        if (logEl.children.length >= 14) logEl.removeChild(logEl.firstElementChild);
        const row = document.createElement('div');
        row.className = 'sl-logrow';
        row.innerHTML =
          '<span class="sl-logrow__t">' + fmt(mins) + '</span>' +
          '<span class="sl-logrow__a">' + ACTIONS[ai % ACTIONS.length] + '</span>' +
          '<span class="sl-check is-active"></span>';
        logEl.appendChild(row);
        scroll();
        await wait(620);
        const check = row.querySelector('.sl-check');
        check.classList.remove('is-active');
        check.classList.add('is-done');
        scroll();
        ai++;
        mins += 1 + (ai % 3);
        await wait(1500);
      }
    })();
  }

  /* ---- 11. Demo-carrousel (pijltjes + dots) ----------------
     Wisselt tussen de demo's; alleen de actieve slide is zichtbaar. */
  const demos = document.querySelector('[data-sl-demos]');
  if (demos) {
    const slides = Array.from(demos.querySelectorAll('.sl-slide'));
    const dotsWrap = demos.querySelector('[data-sl-dots]');
    const prevBtn = demos.querySelector('[data-sl-prev]');
    const nextBtn = demos.querySelector('[data-sl-next]');
    let cur = 0;

    const dots = slides.map((_, i) => {
      const d = document.createElement('button');
      d.type = 'button';
      d.className = 'sl-dot-nav';
      d.setAttribute('aria-label', 'Demo ' + (i + 1));
      d.addEventListener('click', () => go(i));
      if (dotsWrap) dotsWrap.appendChild(d);
      return d;
    });

    function go(i) {
      cur = (i + slides.length) % slides.length;
      slides.forEach((s, j) => s.classList.toggle('is-active', j === cur));
      dots.forEach((d, j) => d.classList.toggle('is-active', j === cur));
      // Laat de actieve slide weten dat 'ie in beeld komt (bv. dashboard animeert dan).
      slides[cur].dispatchEvent(new CustomEvent('sl:show'));
    }

    if (prevBtn) prevBtn.addEventListener('click', () => go(cur - 1));
    if (nextBtn) nextBtn.addEventListener('click', () => go(cur + 1));
    go(0);
  }

  /* ---- 11b. Horizontale carrousels op mobiel (pijltjes + dots) -
     Zelfde stijl als de hero-demo. De diensten-kaarten én de processtappen staan op
     mobiel in een horizontale scroll-snap rij (CSS); deze helper koppelt per rij de
     pijltjes/dots en houdt de actieve dot bij op basis van de scrollpositie. */
  const initTrackCarousel = (track, dotsWrap, prevBtn, nextBtn, label) => {
    if (!track || !dotsWrap) return;
    const items = Array.from(track.children).filter((el) => el.matches('.card, .step'));
    if (!items.length) return;

    const dots = items.map((_, i) => {
      const d = document.createElement('button');
      d.type = 'button';
      d.className = 'sl-dot-nav';
      d.setAttribute('aria-label', label + ' ' + (i + 1));
      d.addEventListener('click', () => goTo(i));
      dotsWrap.appendChild(d);
      return d;
    });

    // Stap = afstand tussen twee items (itembreedte + gap).
    const step = () => (items.length > 1 ? items[1].offsetLeft - items[0].offsetLeft : 1);
    const curIndex = () =>
      Math.max(0, Math.min(items.length - 1, Math.round(track.scrollLeft / step())));

    function goTo(i) {
      i = Math.max(0, Math.min(items.length - 1, i));
      track.scrollTo({ left: items[i].offsetLeft - items[0].offsetLeft, behavior: 'smooth' });
    }
    const syncDots = () => {
      const idx = curIndex();
      dots.forEach((d, j) => d.classList.toggle('is-active', j === idx));
    };

    if (prevBtn) prevBtn.addEventListener('click', () => goTo(curIndex() - 1));
    if (nextBtn) nextBtn.addEventListener('click', () => goTo(curIndex() + 1));

    let tick = false;
    track.addEventListener('scroll', () => {
      if (tick) return;
      tick = true;
      requestAnimationFrame(() => { syncDots(); tick = false; });
    }, { passive: true });
    syncDots();
  };

  initTrackCarousel(
    document.querySelector('[data-cards-track]'),
    document.querySelector('[data-cards-dots]'),
    document.querySelector('[data-cards-prev]'),
    document.querySelector('[data-cards-next]'),
    'Dienst'
  );
  initTrackCarousel(
    document.querySelector('[data-steps-track]'),
    document.querySelector('[data-steps-dots]'),
    document.querySelector('[data-steps-prev]'),
    document.querySelector('[data-steps-next]'),
    'Stap'
  );

  /* ---- 12. Reduced-motion: SVG-datapulsen stoppen ----------
     CSS `animation:none` raakt SMIL (<animateMotion>) niet, dus hier de
     bewegende stipjes in de koppelingen-demo verbergen. */
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    document.querySelectorAll('.sl-net circle').forEach((c) => { c.style.display = 'none'; });
  }
})();
