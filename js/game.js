class Game {
    constructor(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.width = 400;
        this.height = 700;
        this.canvas.width = this.width;
        this.canvas.height = this.height;

        this.state = 'MENU'; // MENU, PLAYING, GAMEOVER
        this.blocks = [];
        this.currentBlock = null;
        this.score = 0;
        this.cameraY = 0;
        this.gravity = 1500;

        this.ruleManager = new RuleManager();
        this.blocksSinceRuleChange = 0;

        // Spawning config
        this.spawnY = 200;
        this.baseSpeed = 200;
        this.currentSpeed = 200;
        this.moveDirection = 1; // 1 or -1

        this.ui = {
            menu: document.getElementById('main-menu'),
            game: document.getElementById('game-ui'),
            gameOver: document.getElementById('game-over'),
            score: document.getElementById('score'),
            finalScore: document.getElementById('final-score'),
            ruleDisplay: document.getElementById('rule-display'),
            ruleName: document.getElementById('rule-name')
        };

        this.bindEvents();
    }

    bindEvents() {
        document.getElementById('btn-start').addEventListener('click', () => this.start());
        document.getElementById('btn-restart').addEventListener('click', () => this.start());

        // Tap / Space to drop
        const dropAction = (e) => {
            if (this.state === 'PLAYING') {
                e.preventDefault();
                this.dropBlock();
            }
        };

        window.addEventListener('keydown', (e) => {
            if (e.code === 'Space') dropAction(e);
        });
        this.canvas.addEventListener('mousedown', dropAction);
        this.canvas.addEventListener('touchstart', dropAction, { passive: false });
    }

    start() {
        this.state = 'PLAYING';
        this.blocks = [];
        this.score = 0;
        this.cameraY = 0;
        this.blocksSinceRuleChange = 0;
        this.currentSpeed = this.baseSpeed;
        this.ruleManager.currentRule = 'NORMAL';

        // Base block
        const base = new Block(100, 600, 200, 50, '#2d3436');
        base.isStatic = true;
        this.blocks.push(base);

        this.spawnBlock();

        this.ui.menu.classList.add('hidden');
        this.ui.gameOver.classList.add('hidden');
        this.ui.game.classList.remove('hidden');
        this.ui.score.textContent = '0';
        this.ui.ruleDisplay.classList.add('hidden');

        this.lastTime = performance.now();
        requestAnimationFrame((t) => this.loop(t));
    }

    spawnBlock() {
        let width = 200;
        const height = 50;
        let highestY = 600;

        // Find the top valid block (not debris)
        const stackBlocks = this.blocks.filter(b => !b.isDebris && b.isStatic);
        if (stackBlocks.length > 0) {
            const topBlock = stackBlocks[stackBlocks.length - 1];
            width = topBlock.width;
            highestY = topBlock.y;
        }

        // Check for rule change
        this.blocksSinceRuleChange++;
        if (this.blocksSinceRuleChange >= 3) {
            this.blocksSinceRuleChange = 0;
            const newRule = this.ruleManager.pickNewRule();
            this.showRule(newRule);
        }

        // Apply Progressive Speed (Base + Score * Multiplier)
        let speed = this.baseSpeed + (this.score * 15);
        this.currentSpeed = speed;

        this.currentBlock = new Block(0, highestY - 100, width, height, this.getRandomColor());
        this.currentBlock.vx = this.currentSpeed;
        this.currentBlock.isStatic = false;
        this.currentBlock.isFalling = false; // Sliding mode

        // Random start side
        if (Math.random() > 0.5) {
            this.currentBlock.x = -width;
            this.moveDirection = 1;
        } else {
            this.currentBlock.x = this.width;
            this.moveDirection = -1;
        }

        this.ruleManager.applyRule(this.currentBlock);
    }

    dropBlock() {
        if (!this.currentBlock || this.currentBlock.isFalling) return;

        this.currentBlock.isFalling = true;
        this.currentBlock.vx = 0;
    }

    loop(time) {
        const dt = (time - this.lastTime) / 1000;
        this.lastTime = time;

        if (this.state === 'PLAYING') {
            this.update(dt);
        }
        this.draw();

        if (this.state === 'PLAYING') {
            requestAnimationFrame((t) => this.loop(t));
        }
    }

    update(dt) {
        // Camera Lerp
        let highestY = 600;
        if (this.blocks.length > 0) {
            highestY = Math.min(...this.blocks.map(b => b.y));
        }

        // We want the highest block to be around y=500 (screen is 700 tall)
        const targetCamY = Math.max(0, 500 - highestY);
        this.cameraY += (targetCamY - this.cameraY) * 5 * dt;

        // Current Block Sliding
        if (this.currentBlock && !this.currentBlock.isFalling) {
            this.currentBlock.x += this.currentSpeed * this.moveDirection * dt;

            // Bounce off walls
            if (this.currentBlock.x < -100 && this.moveDirection < 0) this.moveDirection = 1;
            if (this.currentBlock.x > this.width - 100 && this.moveDirection > 0) this.moveDirection = -1;
        }

        // Update Debris/Falling blocks
        this.blocks.forEach(b => {
            if (b.isFalling) b.update(dt, this.gravity, 2000);
        });

        // Physics Update for current falling block
        if (this.currentBlock && this.currentBlock.isFalling) {
            // Apply gravity
            this.currentBlock.update(dt, this.gravity, 2000);

            // Collision Check
            let landed = false;
            for (let other of this.blocks) {
                if (other.isDebris) continue; // Ignore debris
                if (this.currentBlock.intersects(other)) {
                    // Check if falling downwards onto the block
                    if (this.currentBlock.vy > 0 &&
                        this.currentBlock.y + this.currentBlock.height < other.y + other.height / 2 + 20) {

                        // BOUNCY LOGIC
                        if (this.currentBlock.restitution > 0 && Math.abs(this.currentBlock.vy) > 100) {
                            this.currentBlock.y = other.y - this.currentBlock.height;
                            this.currentBlock.vy = -this.currentBlock.vy * this.currentBlock.restitution;
                            return; // Bounce! Don't land yet.
                        }

                        // SLIPPERY LOGIC
                        // Calculate offset from center
                        const centerDiff = (this.currentBlock.x + this.currentBlock.width / 2) - (other.x + other.width / 2);

                        if (this.currentBlock.friction < 0.1) {
                            // If slippery, slide off based on offset
                            if (Math.abs(centerDiff) > 15) { // Tolerance (15 is middle ground)
                                this.currentBlock.vx = centerDiff * 3; // Slide force (3 is middle ground)
                                this.currentBlock.y = other.y - this.currentBlock.height;
                                this.currentBlock.vy = 0;
                                // Do NOT set static yet, let it slide
                                return;
                            }
                        }

                        // Overhang check (Game Over condition)
                        const overlap = Math.min(this.currentBlock.x + this.currentBlock.width, other.x + other.width) -
                            Math.max(this.currentBlock.x, other.x);

                        if (overlap <= 0) {
                            landed = false; // Should fall
                        } else {
                            // Slicing Logic
                            // If we didn't land perfectly (with some tolerance)
                            if (Math.abs(overlap - this.currentBlock.width) > 2) {
                                // Calculate the new width and position
                                const newWidth = overlap;
                                const newX = Math.max(this.currentBlock.x, other.x);

                                // Create debris for the chopped part
                                const debrisWidth = this.currentBlock.width - newWidth;
                                let debrisX;
                                if (this.currentBlock.x < other.x) {
                                    debrisX = this.currentBlock.x; // Left side chopped
                                } else {
                                    debrisX = this.currentBlock.x + newWidth; // Right side chopped
                                }

                                // Spawn debris (visual only, falls away)
                                const debris = new Block(debrisX, this.currentBlock.y, debrisWidth, this.currentBlock.height, this.currentBlock.color);
                                debris.vx = this.currentBlock.x < other.x ? -50 : 50; // Fly off
                                debris.vy = -50; // Pop up a bit
                                debris.isFalling = true;
                                debris.isStatic = false; // Debris is never static
                                debris.isDebris = true;
                                this.blocks.push(debris);

                                // Update current block
                                this.currentBlock.width = newWidth;
                                this.currentBlock.x = newX;
                            }

                            // Success!
                            this.currentBlock.y = other.y - this.currentBlock.height;
                            this.currentBlock.vy = 0;
                            this.currentBlock.vx = 0;
                            this.currentBlock.isFalling = false;
                            this.currentBlock.isStatic = true;

                            this.blocks.push(this.currentBlock);
                            this.score++;
                            this.ui.score.textContent = this.score;
                            this.spawnBlock();
                            return;
                        }
                    }
                }
            }

            // Check if fell off screen
            if (this.currentBlock.y > this.height + this.cameraY + 100) {
                if (this.currentBlock.isDebris) {
                    // Remove debris from array
                    const index = this.blocks.indexOf(this.currentBlock);
                    if (index > -1) this.blocks.splice(index, 1);
                } else {
                    this.gameOver();
                }
            }
        }
    }

    draw() {
        this.ctx.fillStyle = '#2d3436';
        this.ctx.fillRect(0, 0, this.width, this.height);

        this.ctx.save();
        this.ctx.translate(0, this.cameraY);

        // Draw blocks
        this.blocks.forEach(b => b.draw(this.ctx));
        if (this.currentBlock) this.currentBlock.draw(this.ctx);

        this.ctx.restore();
    }

    gameOver() {
        this.state = 'GAMEOVER';
        this.ui.game.classList.add('hidden');
        this.ui.gameOver.classList.remove('hidden');
        this.ui.finalScore.textContent = this.score;
    }

    showRule(rule) {
        this.ui.ruleName.textContent = this.ruleManager.ruleDescriptions[rule];
        document.getElementById('rule-desc').textContent = this.ruleManager.ruleDetails[rule];
        this.ui.ruleDisplay.classList.remove('hidden');
        setTimeout(() => {
            this.ui.ruleDisplay.classList.add('hidden');
        }, 3000);
    }

    getRandomColor() {
        const colors = ['#00b894', '#0984e3', '#6c5ce7', '#e84393', '#fdcb6e', '#e17055'];
        return colors[Math.floor(Math.random() * colors.length)];
    }
}
