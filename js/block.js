class Block {
    constructor(x, y, width, height, color) {
        this.x = x;
        this.y = y;
        this.width = width;
        this.height = height;
        this.color = color;

        // Physics properties
        this.vx = 0;
        this.vy = 0;
        this.isStatic = false; // If true, it doesn't move (part of the tower)
        this.isFalling = false; // If true, gravity applies

        // Rule modifiers
        this.friction = 0.5; // 0 to 1
        this.restitution = 0.0; // Bounciness
        this.rotation = 0;
        this.angularVelocity = 0;
        this.isInvisible = false;
    }

    update(dt, gravity, groundY) {
        if (this.isStatic) return;

        // Apply Gravity
        this.vy += gravity * dt;

        // Move
        this.x += this.vx * dt;
        this.y += this.vy * dt;
        this.rotation += this.angularVelocity * dt;

        // Friction (if sliding on something)
        if (this.vy === 0 && this.vx !== 0) {
            this.vx *= 0.9; // Simple friction
            if (Math.abs(this.vx) < 10) this.vx = 0;
        }

        // Ground Collision (Game Over check usually happens in Game class, but simple floor here)
        if (this.y + this.height > groundY) {
            this.y = groundY - this.height;
            this.vy = 0;
            this.vx = 0; // Stop on ground
            this.isStatic = true; // Landed on ground (game over usually)
        }
    }

    draw(ctx) {
        ctx.save();
        ctx.translate(this.x + this.width / 2, this.y + this.height / 2);
        ctx.rotate(this.rotation);

        if (this.isInvisible) {
            // Blink effect: Visible for short bursts, then ghost-like
            const t = performance.now() / 1000;
            if (t % 1 < 0.3) {
                ctx.globalAlpha = 1.0; // Fully visible
            } else {
                ctx.globalAlpha = 0.05; // Almost invisible
            }
        }

        ctx.fillStyle = this.color;
        ctx.fillRect(-this.width / 2, -this.height / 2, this.width, this.height);

        // Shine effect
        ctx.fillStyle = 'rgba(255,255,255,0.1)';
        ctx.fillRect(-this.width / 2, -this.height / 2, this.width, this.height / 2);

        ctx.restore();
    }

    // AABB Collision detection
    intersects(other) {
        return (this.x < other.x + other.width &&
            this.x + this.width > other.x &&
            this.y < other.y + other.height &&
            this.y + this.height > other.y);
    }
}
