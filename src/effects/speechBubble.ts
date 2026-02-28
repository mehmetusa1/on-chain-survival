// ========================================
//  Speech Bubble Component
// ========================================

let currentBubble: HTMLElement | null = null;
let bubbleTimeout: ReturnType<typeof setTimeout> | null = null;

export function showSpeechBubble(
    parentEl: HTMLElement,
    text: string,
    duration: number = 4000
): void {
    // Remove existing bubble
    hideSpeechBubble();

    const bubble = document.createElement('div');
    bubble.className = 'speech-bubble';
    bubble.innerHTML = `
    <div class="speech-bubble-content">
      <span class="speech-bubble-text">${text}</span>
    </div>
    <div class="speech-bubble-tail"></div>
  `;

    parentEl.appendChild(bubble);
    currentBubble = bubble;

    // Auto-hide
    bubbleTimeout = setTimeout(() => {
        hideSpeechBubble();
    }, duration);
}

export function hideSpeechBubble(): void {
    if (currentBubble) {
        currentBubble.classList.add('bubble-exit');
        const el = currentBubble;
        setTimeout(() => el.remove(), 300);
        currentBubble = null;
    }
    if (bubbleTimeout) {
        clearTimeout(bubbleTimeout);
        bubbleTimeout = null;
    }
}

// Typing effect speech bubble
export function showTypingBubble(
    parentEl: HTMLElement,
    text: string,
    onComplete?: () => void
): void {
    hideSpeechBubble();

    const bubble = document.createElement('div');
    bubble.className = 'speech-bubble';
    bubble.innerHTML = `
    <div class="speech-bubble-content">
      <span class="speech-bubble-text typing-text"></span>
    </div>
    <div class="speech-bubble-tail"></div>
  `;

    parentEl.appendChild(bubble);
    currentBubble = bubble;

    const textEl = bubble.querySelector('.typing-text')!;
    let i = 0;

    const typeInterval = setInterval(() => {
        if (i < text.length) {
            textEl.textContent += text[i];
            i++;
        } else {
            clearInterval(typeInterval);
            // Auto-hide after a delay
            bubbleTimeout = setTimeout(() => {
                hideSpeechBubble();
                onComplete?.();
            }, 3000);
        }
    }, 30);
}
