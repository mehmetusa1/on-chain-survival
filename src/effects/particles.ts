// ========================================
//  Background Particle System
// ========================================

interface Particle {
    x: number;
    y: number;
    vx: number;
    vy: number;
    radius: number;
    alpha: number;
    color: string;
    life: number;
    maxLife: number;
}

const COLORS = [
    'rgba(131, 110, 249, alpha)', // monad purple
    'rgba(165, 148, 255, alpha)', // light purple
    'rgba(0, 212, 255, alpha)',   // cyan
    'rgba(0, 255, 136, alpha)',   // green
];

let canvas: HTMLCanvasElement | null = null;
let ctx: CanvasRenderingContext2D | null = null;
let particles: Particle[] = [];
let animationId: number = 0;
let running = false;

function createParticle(): Particle {
    const colorTemplate = COLORS[Math.floor(Math.random() * COLORS.length)];
    const alpha = 0.1 + Math.random() * 0.3;
    return {
        x: Math.random() * (canvas?.width || 1920),
        y: Math.random() * (canvas?.height || 1080),
        vx: (Math.random() - 0.5) * 0.3,
        vy: (Math.random() - 0.5) * 0.3 - 0.1,
        radius: 1 + Math.random() * 2,
        alpha,
        color: colorTemplate.replace('alpha', alpha.toString()),
        life: 0,
        maxLife: 300 + Math.random() * 500,
    };
}

function updateParticle(p: Particle): boolean {
    p.x += p.vx;
    p.y += p.vy;
    p.life++;

    const lifeRatio = p.life / p.maxLife;
    if (lifeRatio > 0.8) {
        p.alpha *= 0.98;
    }

    return p.life < p.maxLife && p.alpha > 0.01;
}

function drawParticle(p: Particle): void {
    if (!ctx) return;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.fillStyle = p.color;
    ctx.fill();
}

function animate(): void {
    if (!ctx || !canvas) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Add new particles
    if (particles.length < 60) {
        particles.push(createParticle());
    }

    // Update & draw
    particles = particles.filter(p => {
        const alive = updateParticle(p);
        if (alive) drawParticle(p);
        return alive;
    });

    // Draw connections between nearby particles
    for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
            const dx = particles[i].x - particles[j].x;
            const dy = particles[i].y - particles[j].y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            if (dist < 120) {
                ctx.beginPath();
                ctx.moveTo(particles[i].x, particles[i].y);
                ctx.lineTo(particles[j].x, particles[j].y);
                ctx.strokeStyle = `rgba(131, 110, 249, ${0.06 * (1 - dist / 120)})`;
                ctx.lineWidth = 0.5;
                ctx.stroke();
            }
        }
    }

    if (running) {
        animationId = requestAnimationFrame(animate);
    }
}

export function initParticles(): void {
    canvas = document.getElementById('bg-particles') as HTMLCanvasElement;
    if (!canvas) return;

    ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
        if (canvas) {
            canvas.width = window.innerWidth;
            canvas.height = window.innerHeight;
        }
    };

    resize();
    window.addEventListener('resize', resize);

    running = true;
    animate();
}

export function stopParticles(): void {
    running = false;
    cancelAnimationFrame(animationId);
}

// Burst effect (for level-up, etc.)
export function burstParticles(x: number, y: number, count: number = 30): void {
    for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count;
        const speed = 2 + Math.random() * 3;
        const p = createParticle();
        p.x = x;
        p.y = y;
        p.vx = Math.cos(angle) * speed;
        p.vy = Math.sin(angle) * speed;
        p.maxLife = 60 + Math.random() * 40;
        p.radius = 2 + Math.random() * 3;
        particles.push(p);
    }
}
