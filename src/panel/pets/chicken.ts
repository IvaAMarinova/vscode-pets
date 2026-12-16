import { PetColor } from '../../common/types';
import { Abduction, BasePetType } from '../basepettype';
import { IPetType, States } from '../states';

// Chicken GIFs are 111x101
const CHICKEN_ASPECT = 101 / 111;

export class Chicken extends BasePetType {
    label = 'chicken';
    static possibleColors = [PetColor.white, PetColor.brown, PetColor.gray];
    flailsWhenCarried = true;
    private recoveringTicks = 0;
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

    // ---- Drone abduction: unlike other pets, chickens run for it -----------

    onTargeted(by: IPetType) {
        super.onTargeted(by);
        this.showSpeechBubble('BAWK! 😱', 1500);
    }

    calmDown() {
        if (this.abduction === Abduction.targeted) {
            this.startRecovering(20);
        }
    }

    /** Small chance every tick of wriggling free. */
    struggle(): boolean {
        if (Math.random() < 1 / 600) {
            this.release();
            this.showSpeechBubble('Ha! 🐔', 1500);
            return true;
        }
        return false;
    }

    protected abductionAnimation(): string {
        return 'run'; // flap!
    }

    protected onLanded() {
        this.startRecovering(40);
    }

    private startRecovering(ticks: number) {
        this.abduction = Abduction.recovering;
        this.recoveringTicks = ticks;
    }

    private runAwayFromAbductor() {
        const maxLeft = Math.floor(window.innerWidth * 0.95) - this.width;
        const abductorCenter = this.abductor
            ? this.abductor.left + this.abductor.width / 2
            : this.left;
        const myCenter = this.left + this.width / 2;
        let direction = myCenter >= abductorCenter ? 1 : -1;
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

    protected abductionFrame(): boolean {
        if (this.abduction === Abduction.targeted) {
            this.runAwayFromAbductor();
            return true;
        }
        if (this.abduction === Abduction.recovering) {
            this.runAwayFromAbductor();
            this.recoveringTicks--;
            if (this.recoveringTicks <= 0) {
                this.finishAbduction();
            }
            return true;
        }
        return super.abductionFrame();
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
