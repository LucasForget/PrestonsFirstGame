class RuleManager {
    constructor() {
        this.currentRule = 'NORMAL';
        this.rules = ['NORMAL', 'SLIPPERY', 'BOUNCY', 'INVISIBLE', 'ROTATING'];
        this.ruleDescriptions = {
            'NORMAL': 'NORMAL',
            'SLIPPERY': 'ICE PHYSICS!',
            'BOUNCY': 'BOUNCY BLOCKS!',
            'INVISIBLE': 'GHOST BLOCKS!',
            'ROTATING': 'SPINNING!'
        };
        this.ruleDetails = {
            'NORMAL': 'Everything is back to normal.',
            'SLIPPERY': 'Blocks slide if not centered!',
            'BOUNCY': 'Blocks bounce on impact!',
            'INVISIBLE': 'Blocks are nearly invisible!',
            'ROTATING': 'Blocks spin as they slide.'
        };
    }

    pickNewRule() {
        const index = Math.floor(Math.random() * this.rules.length);
        this.currentRule = this.rules[index];
        return this.currentRule;
    }

    applyRule(block) {
        switch (this.currentRule) {
            case 'SLIPPERY':
                block.friction = 0.01;
                break;
            case 'BOUNCY':
                block.restitution = 0.8;
                break;
            case 'ROTATING':
                block.angularVelocity = (Math.random() - 0.5) * 5;
                break;
            case 'INVISIBLE':
                block.isInvisible = true;
                break;
            default:
                block.friction = 0.5;
                block.restitution = 0;
                break;
        }
    }
}
