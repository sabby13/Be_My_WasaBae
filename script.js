const noBtn = document.getElementById("no-btn");
const yesBtn = document.getElementById("yes-btn");
const response = document.getElementById("response");
const gifContainer = document.getElementById("gif-container");

// Intro sequence: garden grows -> invitation types in -> buttons reveal
(() => {
  const stage = document.getElementById('message-stage');
  const actions = document.getElementById('actions');
  const invitation = stage ? stage.querySelector('.invitation') : null;
  if (!stage || !actions || !invitation) return;

  const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const revealActions = () => actions.classList.add('is-revealed');

  const prepareTypewriter = (el) => {
    const chars = [];
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) {
      const node = walker.currentNode;
      // Only type the actual words; skip HTML formatting whitespace so there are no pauses.
      if (!node.nodeValue || !node.nodeValue.trim().length) continue;
      if (!node.parentElement || !node.parentElement.closest('.inv-word')) continue;
      nodes.push(node);
    }
    nodes.forEach(node => {
      const frag = document.createDocumentFragment();
      Array.from(node.nodeValue).forEach(ch => {
        const span = document.createElement('span');
        span.className = 'tw-char';
        span.textContent = ch;
        frag.appendChild(span);
        chars.push({ span, ch });
      });
      node.parentNode.replaceChild(frag, node);
    });
    return chars;
  };

  const runTypewriter = (chars, done) => {
    let i = 0;
    const cursor = document.createElement('span');
    cursor.className = 'tw-cursor';
    cursor.textContent = '|';
    cursor.setAttribute('aria-hidden', 'true');

    const placeCursor = () => {
      if (i < chars.length) {
        chars[i].span.parentNode.insertBefore(cursor, chars[i].span);
      } else {
        // end: place after last char
        const last = chars[chars.length - 1].span;
        last.parentNode.insertBefore(cursor, last.nextSibling);
      }
    };

    placeCursor();
    const step = () => {
      if (i >= chars.length) {
        cursor.remove();
        done();
        return;
      }
      chars[i].span.classList.add('tw-show');
      const ch = chars[i].ch;
      i++;
      placeCursor();
      // Smooth, human-ish typing rhythm with no mechanical pauses.
      let delay = 34 + Math.random() * 22;
      if (ch === ' ') delay = 24;
      setTimeout(step, delay);
    };
    step();
  };

  const revealInvitation = () => {
    if (stage.dataset.revealed) { revealActions(); return; }
    stage.dataset.revealed = '1';

    const chars = prepareTypewriter(invitation);
    stage.classList.add('typing-ready');

    if (reduce) {
      chars.forEach(c => c.span.classList.add('tw-show'));
      revealActions();
      return;
    }

    runTypewriter(chars, () => {
      // 2s pause after the tagline, then fade the buttons in.
      setTimeout(revealActions, 2000);
    });
  };

  if (reduce) {
    revealInvitation();
    return;
  }

  window.addEventListener('gardenIntroComplete', () => {
    revealInvitation();
  }, { once: true });

  // Safety fallback: never leave content permanently hidden if event is missed.
  setTimeout(() => {
    if (!stage.dataset.revealed) revealInvitation();
  }, 8000);
})();
const secretBtn = document.getElementById("secret-btn");
const overlay = document.getElementById("overlay");
const closePopup = document.getElementById("close-popup");

// Move NO button away smoothly
function dodgeNo(clientX, clientY) {
    const btnRect = noBtn.getBoundingClientRect();
    const mouseX = clientX;
    const mouseY = clientY;

    const offsetX = btnRect.left + btnRect.width / 2 - mouseX;
    const offsetY = btnRect.top + btnRect.height / 2 - mouseY;

    const moveX = offsetX > 0 ? 100 : -100;
    const moveY = offsetY > 0 ? 50 : -50;

    let newX = btnRect.left + moveX;
    let newY = btnRect.top + moveY;

    newX = Math.max(0, Math.min(window.innerWidth - btnRect.width, newX));
    newY = Math.max(0, Math.min(window.innerHeight - btnRect.height, newY));

    noBtn.style.transform = `translate(${newX - btnRect.left}px, ${newY - btnRect.top}px)`;
}

noBtn.addEventListener("mousemove", (event) => {
    dodgeNo(event.clientX, event.clientY);
});

// Mobile/touch support: keep NO playful but inside the viewport.
noBtn.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "mouse") return;
    event.preventDefault();
    dodgeNo(event.clientX, event.clientY);
});
noBtn.addEventListener("touchstart", (event) => {
    const t = event.touches && event.touches[0];
    if (!t) return;
    dodgeNo(t.clientX, t.clientY);
}, { passive: true });

// Heart blast function
function createHeartBurst() {
    const centerX = window.innerWidth / 2;
    const centerY = window.innerHeight / 2;

    const heartCount = 30;
    const maxDist = Math.max(window.innerWidth, window.innerHeight) * 0.85;
    for (let i = 0; i < heartCount; i++) {
        const heart = document.createElement("img");
        heart.src = "heart.png";
        heart.classList.add("heart");
        document.body.appendChild(heart);

        const angle = Math.random() * Math.PI * 2;
        const dist = Math.random() * maxDist + 80;
        const moveX = Math.cos(angle) * dist;
        const moveY = Math.sin(angle) * dist;

        heart.style.left = `${centerX - 130}px`;
        heart.style.top = `${centerY - 130}px`;

        heart.animate([
            { transform: `translate(0, 0) scale(1)`, opacity: 1 },
            { transform: `translate(${moveX}px, ${moveY}px) scale(0.6)`, opacity: 0 }
        ], {
            duration: 1800,
            easing: "ease-out",
            fill: "forwards"
        });

        setTimeout(() => heart.remove(), 2300);
    }
}

// YES click handler
yesBtn.addEventListener("click", () => {
    startSakura();
    let burstInterval = setInterval(createHeartBurst, 200);

    setTimeout(() => {
        clearInterval(burstInterval);

        // Grow the response as a visible Type Garden bush (flowers + text).
        let responseCanvas = document.getElementById("response-cv");
        if (!responseCanvas) {
            responseCanvas = document.createElement("canvas");
            responseCanvas.id = "response-cv";
            responseCanvas.setAttribute("aria-hidden", "true");
            document.body.appendChild(responseCanvas);
        }
        responseCanvas.style.display = "block";
        if (!window.responseGarden && typeof window.createResponseGarden === "function") {
            window.responseGarden = window.createResponseGarden(
                "response-cv",
                "I always knew you were gonna say YES!"
            );
        }

        response.style.display = "block";
        response.style.opacity = "0";
        response.animate([{ opacity: "0" }, { opacity: "1" }], {
            duration: 1000,
            fill: "forwards"
        });
    }, 2500);

    // Fade out buttons
    yesBtn.classList.add("fade-out");
    noBtn.classList.add("fade-out");

    // Once the rose animation starts, fade out the background homepage
    // (garden + invitation) since it's no longer needed.
    const gardenLayer = document.getElementById("garden-cv");
    const homeMain = document.querySelector("main");
    setTimeout(() => {
        if (homeMain) homeMain.classList.add("fade-out");
        if (gardenLayer) gardenLayer.classList.add("fade-out");
    }, 220);

    // Show GIF after delay
    setTimeout(() => {
        gifContainer.style.display = "block";
    
        // Wait for gif to be fully visible before showing secret button
        setTimeout(() => {
            secretBtn.style.display = "block";
        }, 500); // Delay can be adjusted if needed
    }, 6000);
    
});

// Secret Button Popup Logic
secretBtn.addEventListener("click", () => {
    overlay.style.display = "flex";
    document.body.classList.add("dim-background");
});

closePopup.addEventListener("click", () => {
    overlay.style.display = "none";
    document.body.classList.remove("dim-background");
});

// Sakura petals (kept for later use; do not start on initial screen)
let sakuraInterval = null;
function createSakura() {
    const petal = document.createElement("div");
    petal.classList.add("sakura");
    document.body.appendChild(petal);

    const startX = Math.random() * window.innerWidth;
    const duration = Math.random() * 5 + 5;

    petal.style.left = `${startX}px`;
    petal.style.animationDuration = `${duration}s`;

    setTimeout(() => petal.remove(), duration * 1000);
}

function startSakura() {
    if (sakuraInterval) return;
    sakuraInterval = setInterval(createSakura, 300);
}
