const noBtn = document.getElementById("no-btn");
const yesBtn = document.getElementById("yes-btn");
const response = document.getElementById("response");
const gifContainer = document.getElementById("gif-container");

// Intro sequence: garden grows -> invitation reveals -> buttons reveal
(() => {
  const stage = document.getElementById('message-stage');
  const actions = document.getElementById('actions');
  if (!stage || !actions) return;

  const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const revealActions = () => actions.classList.add('is-revealed');
  const revealInvitation = () => {
    if (stage.classList.contains('is-revealed')) {
      revealActions();
      return;
    }
    stage.classList.add('is-revealed');
    if (reduce) {
      revealActions();
      return;
    }
    // After invitation reveal completes, reveal controls.
    const onDone = (e) => {
      if (e.target !== stage || e.propertyName !== 'opacity') return;
      stage.removeEventListener('transitionend', onDone);
      revealActions();
    };
    stage.addEventListener('transitionend', onDone);
    // Safety fallback only (if transitionend is missed).
    setTimeout(() => {
      if (!actions.classList.contains('is-revealed')) revealActions();
    }, 1000);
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
    if (!stage.classList.contains('is-revealed')) revealInvitation();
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

    for (let i = 0; i < 30; i++) {
        const heart = document.createElement("img");
        heart.src = "heart.png";
        heart.classList.add("heart");
        document.body.appendChild(heart);

        const angle = Math.random() * Math.PI * 2;
        const speed = Math.random() * 300 + 100;
        const moveX = Math.cos(angle) * speed;
        const moveY = Math.sin(angle) * speed;

        heart.style.left = `${centerX - 25}px`;
        heart.style.top = `${centerY - 25}px`;

        heart.animate([
            { transform: `translate(0, 0) scale(1)`, opacity: 1 },
            { transform: `translate(${moveX}px, ${moveY}px) scale(0.5)`, opacity: 0 }
        ], {
            duration: 1500,
            easing: "ease-out",
            fill: "forwards"
        });

        setTimeout(() => heart.remove(), 2000);
    }
}

// YES click handler
yesBtn.addEventListener("click", () => {
    startSakura();
    let burstInterval = setInterval(createHeartBurst, 200);

    setTimeout(() => {
        clearInterval(burstInterval);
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
