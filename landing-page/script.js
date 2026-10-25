/**
 * My Voice v1.5 · Interactive Landing Page Scripts
 * Features:
 * - Dynamic Typewriter Text Animation for the Home/Hero section
 * - Bidirectional Pop-up Scroll Animation (Fade In / Fade Out) for all sections
 * - Interactive Voice Dictation Studio with Speech-Sync Transcript
 * - Interactive Waveform Spectrum with Hover Ripple
 * - Accessible FAQ Accordion & Mobile Navigation
 */

document.addEventListener('DOMContentLoaded', () => {
  // --- 1. Dynamic Typewriter Text Animation (Home Section) ---
  const animatedWordElem = document.getElementById('animatedWord');
  if (animatedWordElem) {
    const wordsToAnimate = [
      'thoughts',
      'action items',
      'meeting recaps',
      'study notes',
      'brainstorms'
    ];
    let wordIdx = 0;
    let charIdx = 0;
    let isDeleting = false;
    let typingSpeed = 90;

    function typeLoop() {
      const currentWord = wordsToAnimate[wordIdx];
      
      if (isDeleting) {
        animatedWordElem.textContent = currentWord.substring(0, charIdx - 1);
        charIdx--;
        typingSpeed = 45;
      } else {
        animatedWordElem.textContent = currentWord.substring(0, charIdx + 1);
        charIdx++;
        typingSpeed = 95;
      }

      if (!isDeleting && charIdx === currentWord.length) {
        typingSpeed = 1900; // Pause on completed word
        isDeleting = true;
      } else if (isDeleting && charIdx === 0) {
        isDeleting = false;
        wordIdx = (wordIdx + 1) % wordsToAnimate.length;
        typingSpeed = 380; // Brief pause before starting next word
      }

      setTimeout(typeLoop, typingSpeed);
    }

    setTimeout(typeLoop, 600);
  }

  // --- 2. Bidirectional Section Pop-Up Animation (Fade In & Fade Out) ---
  const sectionElements = document.querySelectorAll('.section-reveal');
  
  if ('IntersectionObserver' in window) {
    const sectionObserverOptions = {
      root: null,
      rootMargin: '0px 0px -40px 0px',
      threshold: 0.12
    };

    const sectionObserver = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
        } else {
          // Fade out / scale down when scrolling out of view
          entry.target.classList.remove('is-visible');
        }
      });
    }, sectionObserverOptions);

    sectionElements.forEach(el => sectionObserver.observe(el));
  } else {
    // Graceful fallback for non-supporting browsers
    sectionElements.forEach(el => el.classList.add('is-visible'));
  }

  // --- 3. Mobile Navigation Menu Toggle ---
  const menuToggle = document.querySelector('.menu-toggle');
  const navLinks = document.querySelector('.nav-links');

  if (menuToggle && navLinks) {
    menuToggle.addEventListener('click', (e) => {
      e.stopPropagation();
      const isOpen = navLinks.classList.toggle('nav-links-open');
      menuToggle.setAttribute('aria-expanded', isOpen);
    });

    navLinks.querySelectorAll('a').forEach(link => {
      link.addEventListener('click', () => {
        navLinks.classList.remove('nav-links-open');
        menuToggle.setAttribute('aria-expanded', 'false');
      });
    });

    document.addEventListener('click', (e) => {
      if (!navLinks.contains(e.target) && !menuToggle.contains(e.target)) {
        navLinks.classList.remove('nav-links-open');
        menuToggle.setAttribute('aria-expanded', 'false');
      }
    });
  }

  // --- 4. Interactive FAQ Accordion ---
  const faqItems = document.querySelectorAll('.faq-accordion-item');

  faqItems.forEach((item, index) => {
    const trigger = item.querySelector('.faq-trigger');
    const panel = item.querySelector('.faq-panel');

    if (!trigger || !panel) return;

    trigger.setAttribute('aria-controls', `faq-panel-${index + 1}`);
    panel.setAttribute('id', `faq-panel-${index + 1}`);

    trigger.addEventListener('click', () => {
      const isCurrentlyOpen = item.classList.contains('faq-open');

      // Close all other accordion items
      faqItems.forEach(otherItem => {
        if (otherItem !== item && otherItem.classList.contains('faq-open')) {
          otherItem.classList.remove('faq-open');
          const otherTrigger = otherItem.querySelector('.faq-trigger');
          const otherPanel = otherItem.querySelector('.faq-panel');
          if (otherTrigger) otherTrigger.setAttribute('aria-expanded', 'false');
          if (otherPanel) otherPanel.style.display = 'none';
        }
      });

      // Toggle clicked item
      if (isCurrentlyOpen) {
        item.classList.remove('faq-open');
        trigger.setAttribute('aria-expanded', 'false');
        panel.style.display = 'none';
      } else {
        item.classList.add('faq-open');
        trigger.setAttribute('aria-expanded', 'true');
        panel.style.display = 'block';
      }
    });
  });

  // --- 5. Interactive Voice Studio & Speech Sync Simulation ---
  const voicePlayBtn = document.getElementById('voicePlayBtn');
  const playBtnLabel = document.getElementById('playBtnLabel');
  const voiceWaveform = document.getElementById('voiceWaveform');
  const playbackTimer = document.getElementById('playbackTimer');
  const words = document.querySelectorAll('.trans-word');
  const previewResultCard = document.getElementById('previewResultCard');

  let isPlaying = true;
  let playbackSeconds = 14;
  let wordIndex = 0;
  let timerInterval = null;
  let wordInterval = null;
  let audioCtx = null;
  let oscillator = null;
  let gainNode = null;

  function initAmbientAudio() {
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      if (!audioCtx) {
        audioCtx = new AudioContext();
      }
      if (audioCtx.state === 'suspended') {
        audioCtx.resume();
      }

      oscillator = audioCtx.createOscillator();
      const filter = audioCtx.createBiquadFilter();
      gainNode = audioCtx.createGain();

      oscillator.type = 'triangle';
      oscillator.frequency.setValueAtTime(320, audioCtx.currentTime);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(750, audioCtx.currentTime);

      gainNode.gain.setValueAtTime(0.0001, audioCtx.currentTime);
      gainNode.gain.linearRampToValueAtTime(0.018, audioCtx.currentTime + 0.3);

      oscillator.connect(filter);
      filter.connect(gainNode);
      gainNode.connect(audioCtx.destination);
      oscillator.start();

      const modInterval = setInterval(() => {
        if (!isPlaying || !oscillator) {
          clearInterval(modInterval);
          return;
        }
        const vocalPitches = [280, 310, 340, 290, 330, 360, 305];
        const randomPitch = vocalPitches[Math.floor(Math.random() * vocalPitches.length)];
        if (oscillator && audioCtx) {
          oscillator.frequency.cancelScheduledValues(audioCtx.currentTime);
          oscillator.frequency.linearRampToValueAtTime(randomPitch, audioCtx.currentTime + 0.2);
        }
      }, 240);
    } catch (e) {
      // Audio autoplay gracefully handled
    }
  }

  function stopAmbientAudio() {
    try {
      if (gainNode && audioCtx) {
        gainNode.gain.linearRampToValueAtTime(0.0001, audioCtx.currentTime + 0.15);
        setTimeout(() => {
          if (oscillator) {
            oscillator.stop();
            oscillator.disconnect();
            oscillator = null;
          }
        }, 180);
      }
    } catch (e) {}
  }

  function startPlayback() {
    isPlaying = true;
    if (voicePlayBtn) voicePlayBtn.classList.add('is-playing');
    if (playBtnLabel) playBtnLabel.textContent = 'Pause memo';
    if (voiceWaveform) voiceWaveform.classList.add('playing');

    clearInterval(timerInterval);
    clearInterval(wordInterval);

    timerInterval = setInterval(() => {
      playbackSeconds++;
      if (playbackSeconds > 28) {
        playbackSeconds = 14;
      }
      const formatted = playbackSeconds < 10 ? `00:0${playbackSeconds}` : `00:${playbackSeconds}`;
      if (playbackTimer) playbackTimer.textContent = formatted;
    }, 1000);

    wordInterval = setInterval(() => {
      words.forEach(w => w.classList.remove('active-speaking'));

      if (wordIndex < words.length) {
        words[wordIndex].classList.add('active-speaking');
        words[wordIndex].classList.add('spoken');
        wordIndex++;
      } else {
        if (previewResultCard) {
          previewResultCard.classList.add('note-completed');
          setTimeout(() => {
            previewResultCard.classList.remove('note-completed');
            words.forEach(w => {
              w.classList.remove('active-speaking');
              w.classList.remove('spoken');
            });
            wordIndex = 0;
          }, 1400);
        }
      }
    }, 320);
  }

  function pausePlayback() {
    isPlaying = false;
    if (voicePlayBtn) voicePlayBtn.classList.remove('is-playing');
    if (playBtnLabel) playBtnLabel.textContent = 'Play memo';
    if (voiceWaveform) voiceWaveform.classList.remove('playing');
    clearInterval(timerInterval);
    clearInterval(wordInterval);
    stopAmbientAudio();
  }

  if (voicePlayBtn) {
    voicePlayBtn.addEventListener('click', () => {
      if (isPlaying) {
        pausePlayback();
      } else {
        startPlayback();
        initAmbientAudio();
      }
    });
  }

  // Waveform interactive hover wave ripple
  if (voiceWaveform) {
    const waveBars = voiceWaveform.querySelectorAll('i');
    voiceWaveform.addEventListener('mousemove', (e) => {
      const rect = voiceWaveform.getBoundingClientRect();
      const relativeX = e.clientX - rect.left;
      const progress = Math.max(0, Math.min(1, relativeX / rect.width));
      const targetIdx = Math.floor(progress * waveBars.length);

      waveBars.forEach((bar, idx) => {
        const dist = Math.abs(idx - targetIdx);
        if (dist < 4) {
          const boost = (1 - dist / 4) * 0.45;
          bar.style.transform = `scaleY(${1 + boost})`;
        } else {
          bar.style.transform = '';
        }
      });
    });

    voiceWaveform.addEventListener('mouseleave', () => {
      waveBars.forEach(bar => {
        bar.style.transform = '';
      });
    });
  }

  // Auto-start initial playback loop
  startPlayback();

  // --- 6. Smooth Anchor Scrolling with Header Offset ---
  document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', function (e) {
      const targetId = this.getAttribute('href');
      if (targetId && targetId !== '#') {
        const targetElem = document.querySelector(targetId);
        if (targetElem) {
          e.preventDefault();
          const headerOffset = 84;
          const elementPosition = targetElem.getBoundingClientRect().top;
          const offsetPosition = elementPosition + window.pageYOffset - headerOffset;

          window.scrollTo({
            top: offsetPosition,
            behavior: 'smooth'
          });
        }
      }
    });
  });

  // --- 7. Scroll Trigger for Mobile Sticky CTA Bar ---
  const mobileSticky = document.querySelector('.mobile-sticky-bar');
  if (mobileSticky) {
    window.addEventListener('scroll', () => {
      if (window.scrollY > 380) {
        mobileSticky.classList.add('sticky-visible');
      } else {
        mobileSticky.classList.remove('sticky-visible');
      }
    }, { passive: true });
  }
});
