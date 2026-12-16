import { PetColor } from '../../common/types';
import { BasePetType } from '../basepettype';
import { IPetType, resolveState, States } from '../states';

// Chicken GIFs are 111x101
const CHICKEN_ASPECT = 101 / 111;

/** What the chicken is doing while a drone is after it. */
export const enum ChickenPanic {
    none = 'none',
    fleeing = 'fleeing', // a drone is coming, run!
    carried = 'carried', // positioned by the drone every frame
    falling = 'falling', // dropped or wriggled free
    shaken = 'shaken', // back on the ground, still running away
}

const PANIC_LINES = ['BAWK!', 'BAWK BAWK!', '😱', 'Put me down!', '🐔💨'];

export class Chicken extends BasePetType {
    label = 'chicken';
    static possibleColors = [PetColor.white, PetColor.brown, PetColor.gray];
    panic: ChickenPanic = ChickenPanic.none;
    private pursuer: IPetType | undefined;
    private fallVelocity = 0;
    private shakenTicks = 0;
    private lastSquawk = 0;
    private dashTicks = 0;
    private dashDirection = 1;
    sequence = {
        startingState: States.sitIdle,
        sequenceStates: [
            {
                state: States.sitIdle,
                possibleNextStates: [
                    States.walkRight,
                    States.runRight,
                    States.swipe,
                ],
            },
            {
                state: States.walkRight,
                possibleNextStates: [States.walkLeft, States.runLeft],
            },
            {
                state: States.runRight,
                possibleNextStates: [States.walkLeft, States.runLeft],
            },
            {
                state: States.walkLeft,
                possibleNextStates: [States.sitIdle],
            },
            {
                state: States.runLeft,
                possibleNextStates: [States.sitIdle],
            },
            {
                state: States.chase,
                possibleNextStates: [States.idleWithBall],
            },
            {
                state: States.swipe,
                possibleNextStates: [States.sitIdle],
            },
            {
                state: States.idleWithBall,
                possibleNextStates: [
                    States.walkRight,
                    States.walkLeft,
                    States.runLeft,
                    States.runRight,
                    States.swipe,
                ],
            },
        ],
    };
    get height(): number {
        return this.width * CHICKEN_ASPECT;
    }

    /** True when the chicken is on the ground minding its own business. */
    get canBeAbducted(): boolean {
        return (
            this.panic === ChickenPanic.none &&
            this.currentStateEnum !== States.swipe &&
            this.currentStateEnum !== States.chase &&
            this.bottom <= this.floor + 1
        );
    }

    private squawk(force = false) {
        const now = Date.now();
        if (force || now - this.lastSquawk > 2500) {
            this.lastSquawk = now;
            const line =
                PANIC_LINES[Math.floor(Math.random() * PANIC_LINES.length)];
            this.showSpeechBubble(line, 1500);
        }
    }

    /** A drone has spotted the chicken. */
    startFleeing(pursuer: IPetType) {
        this.pursuer = pursuer;
        this.panic = ChickenPanic.fleeing;
        this.squawk(true);
    }

    /** The drone has the chicken in its claw. */
    grab() {
        this.panic = ChickenPanic.carried;
        this.squawk(true);
    }

    /** Dropped by the drone (or escaped): fall to the ground. */
    release() {
        this.panic = ChickenPanic.falling;
        this.fallVelocity = 0;
    }

    /** The drone gave up before catching the chicken. */
    calmDown() {
        if (this.panic === ChickenPanic.fleeing) {
            this.becomeShaken(20);
        }
    }

    /**
     * While carried, the chicken struggles: every tick there is a small chance
     * it wriggles free. Returns true if it escaped.
     */
    struggle(): boolean {
        this.squawk();
        if (Math.random() < 1 / 600) {
            this.release();
            this.showSpeechBubble('Ha! 🐔', 1500);
            return true;
        }
        return false;
    }

    private becomeShaken(ticks: number) {
        this.panic = ChickenPanic.shaken;
        this.shakenTicks = ticks;
    }

    private runAwayFromPursuer() {
        const maxLeft = Math.floor(window.innerWidth * 0.95) - this.width;
        const pursuerCenter = this.pursuer
            ? this.pursuer.left + this.pursuer.width / 2
            : this.left;
        const myCenter = this.left + this.width / 2;
        let direction = myCenter >= pursuerCenter ? 1 : -1;
        if (this.dashTicks > 0) {
            this.dashTicks--;
            direction = this.dashDirection;
        } else if (
            (direction > 0 && this.left >= maxLeft) ||
            (direction < 0 && this.left <= 0)
        ) {
            // Cornered against a wall: dash back past underneath the drone
            this.dashDirection = -direction;
            this.dashTicks = 15 + Math.floor(Math.random() * 15);
            direction = this.dashDirection;
        }
        const newLeft = Math.min(
            maxLeft,
            Math.max(0, this.left + direction * this.speed * 1.6),
        );
        this.positionLeft(newLeft);
        if (direction > 0) {
            this.faceRight();
        } else {
            this.faceLeft();
        }
        this.setAnimation('run');
    }

    nextFrame() {
        switch (this.panic) {
            case ChickenPanic.none:
                super.nextFrame();
                return;
            case ChickenPanic.carried:
                // The drone moves us; just flap
                this.setAnimation('run');
                return;
            case ChickenPanic.fleeing:
                this.runAwayFromPursuer();
                this.squawk();
                return;
            case ChickenPanic.falling:
                this.setAnimation('run');
                this.fallVelocity = Math.min(this.fallVelocity + 0.8, 14);
                if (this.bottom - this.fallVelocity <= this.floor) {
                    this.positionBottom(this.floor);
                    this.becomeShaken(40);
                    this.squawk(true);
                } else {
                    this.positionBottom(this.bottom - this.fallVelocity);
                }
                return;
            case ChickenPanic.shaken:
                this.runAwayFromPursuer();
                this.shakenTicks--;
                if (this.shakenTicks <= 0) {
                    this.panic = ChickenPanic.none;
                    this.pursuer = undefined;
                    this.currentStateEnum = States.sitIdle;
                    this.currentState = resolveState(States.sitIdle, this);
                }
                return;
        }
    }

    get emoji(): string {
        return '🐔';
    }
    get hello(): string {
        return ` Puk Puk Pukaaak - just let me lay my egg. 🥚`;
    }
}

export const CHICKEN_NAMES: ReadonlyArray<string> = [
    'Hen Solo',
    'Cluck Vader',
    'Obi Wan Henobi',
    'Albert Eggstein',
    'Abrahen Lincoln',
    'Cluck Norris',
    'Sir Clucks-A-Lot',
    'Frank-hen-stein',
    'Richard',
    'Dixi',
    'Nugget',
    'Bella',
    'Cotton',
    'Pip',
    'Lucky',
    'Polly',
    'Mirabel',
    'Elsa',
    'Bon-Bon',
    'Ruby',
    'Rosie',
    'Teriyaki',
    'Penguin',
    'Sybil',
];
