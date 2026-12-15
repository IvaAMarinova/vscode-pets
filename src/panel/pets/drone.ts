import { PetColor, PetSize } from '../../common/types';
import { BasePetType } from '../basepettype';
import { BallState, LieState, PetInstanceState, States } from '../states';

// Drone GIF frames are 68x59 (stored at 4x resolution)
const SPRITE_ASPECT = 59 / 68;

// How much faster the drone flies when it is fetching the ball
const CHASE_SPEED_MULTIPLIER = 2.5;

const FLYING_STATES: ReadonlyArray<States> = [
    States.walkRight,
    States.walkLeft,
    States.runRight,
    States.runLeft,
    States.chaseFriend,
];

/**
 * A drone that flies all over the panel instead of walking along the floor.
 *
 * Horizontal movement comes from the regular state machine; on top of that the
 * drone steers its altitude: while flying it keeps picking random heights
 * between the floor and the top of the panel, it swoops down to the ball when
 * fetching, and it flies down and lands before napping.
 */
export class Drone extends BasePetType {
    label = 'drone';
    static possibleColors = [PetColor.white];
    private altitudeTarget: number | undefined;
    private ball: BallState | undefined;
    private ballCanvas: HTMLCanvasElement | undefined;
    sequence = {
        startingState: States.sitIdle,
        sequenceStates: [
            {
                state: States.sitIdle,
                possibleNextStates: [
                    States.walkRight,
                    States.runRight,
                    States.lie,
                ],
            },
            {
                state: States.lie,
                possibleNextStates: [States.walkRight, States.walkLeft],
            },
            {
                state: States.walkRight,
                possibleNextStates: [
                    States.sitIdle,
                    States.lie,
                    States.walkLeft,
                    States.runLeft,
                ],
            },
            {
                state: States.runRight,
                possibleNextStates: [
                    States.sitIdle,
                    States.walkLeft,
                    States.runLeft,
                ],
            },
            {
                state: States.walkLeft,
                possibleNextStates: [
                    States.sitIdle,
                    States.lie,
                    States.walkRight,
                    States.runRight,
                ],
            },
            {
                state: States.runLeft,
                possibleNextStates: [
                    States.sitIdle,
                    States.walkRight,
                    States.runRight,
                ],
            },
            {
                state: States.chase,
                possibleNextStates: [States.idleWithBall],
            },
            {
                state: States.idleWithBall,
                possibleNextStates: [
                    States.sitIdle,
                    States.walkRight,
                    States.walkLeft,
                ],
            },
        ],
    };
    calculateSpriteWidth(size: PetSize): number {
        // Much bigger than the other pets on purpose
        switch (size) {
            case PetSize.small:
                return 88;
            case PetSize.medium:
                return 120;
            case PetSize.large:
                return 240;
            case PetSize.nano:
            default:
                return 64;
        }
    }

    private get spriteHeight(): number {
        return Math.round(this.calculateSpriteWidth(this.size) * SPRITE_ASPECT);
    }

    /** Highest `bottom` the drone may fly at, keeping it inside the panel. */
    private get ceiling(): number {
        return Math.max(this.floor, window.innerHeight - this.spriteHeight - 8);
    }

    private clampAltitude(bottom: number): number {
        return Math.min(this.ceiling, Math.max(this.floor, bottom));
    }

    private randomAltitude(): number {
        return this.floor + Math.random() * (this.ceiling - this.floor);
    }

    get speed(): number {
        const base = super.speed;
        if (this.currentStateEnum === States.chase) {
            // Zoom after the ball. Capped so a single step never jumps past
            // the 15px window in which the ball gets caught.
            return Math.min(base * CHASE_SPEED_MULTIPLIER, 12);
        }
        return base;
    }

    chase(ballState: BallState, canvas: HTMLCanvasElement) {
        this.ball = ballState;
        this.ballCanvas = canvas;
        super.chase(ballState, canvas);
    }

    recoverState(state: PetInstanceState) {
        // Keep flying at the saved altitude instead of dropping to the floor
        const altitude = this.bottom;
        super.recoverState(state);
        if (this.currentStateEnum !== States.lie) {
            this.positionBottom(this.clampAltitude(altitude));
        }
    }

    nextFrame() {
        super.nextFrame();

        const state = this.currentStateEnum;
        let vSpeed = Math.max(1, this.speed * 0.6);
        let target: number;

        if (state === States.lie) {
            // Fly down and land before napping; rotors keep spinning until
            // touchdown and the nap timer only starts once landed.
            target = this.floor;
            vSpeed *= 2;
            if (this.bottom > this.floor) {
                this.setAnimation('walk');
                if (this.currentState instanceof LieState) {
                    this.currentState.idleCounter = 0;
                }
            }
        } else if (
            state === States.chase &&
            this.ball &&
            this.ballCanvas &&
            !this.ball.paused
        ) {
            // Swoop to the ball's height so the claw lines up with it
            target =
                this.ballCanvas.height - this.ball.cy - this.spriteHeight * 0.1;
            vSpeed *= 1.5;
        } else if (FLYING_STATES.includes(state)) {
            if (
                this.altitudeTarget === undefined ||
                Math.abs(this.bottom - this.altitudeTarget) <= vSpeed
            ) {
                this.altitudeTarget = this.randomAltitude();
            }
            target = this.altitudeTarget;
            if (state === States.runLeft || state === States.runRight) {
                vSpeed *= 1.5;
            }
        } else {
            // Idle / petted / holding the ball: hover in place
            if (this.bottom > this.ceiling) {
                this.positionBottom(this.ceiling);
            }
            return;
        }

        target = this.clampAltitude(target);
        const delta = target - this.bottom;
        if (Math.abs(delta) <= vSpeed) {
            this.positionBottom(target);
        } else {
            this.positionBottom(this.bottom + Math.sign(delta) * vSpeed);
        }
    }

    get emoji(): string {
        return '🚁';
    }
    get hello(): string {
        return `*bzzzz* beep boop!`;
    }
}

export const DRONE_NAMES: ReadonlyArray<string> = [
    'Buzz',
    'Pixel',
    'Rotor',
    'Zippy',
    'Hover',
    'Bolt',
    'Echo',
    'Nimbus',
    'Sky',
    'Whirr',
    'Bleep',
    'Orbit',
    'Gizmo',
    'Comet',
    'Quad',
];
