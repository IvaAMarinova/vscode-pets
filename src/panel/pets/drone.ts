import { PetColor, PetSize } from '../../common/types';
import { BasePetType } from '../basepettype';
import {
    BallState,
    IPetType,
    LieState,
    PetInstanceState,
    resolveState,
    States,
} from '../states';
import { Chicken, ChickenPanic } from './chicken';

// Drone GIF frames are 68x59 (stored at 4x resolution)
const SPRITE_ASPECT = 59 / 68;

// How much faster the drone flies when it is fetching the ball
const CHASE_SPEED_MULTIPLIER = 2.5;

// Height of the claw tip above the bottom of the drone sprite (68x59 frame)
const CLAW_HEIGHT = 13 / 59;
// The chicken's head is this far up its sprite; it hangs from the claw by it
const CHICKEN_GRIP = 0.88;

// Ticks are 100ms
const FIRST_HUNT_COOLDOWN = 50; // ~5s after the drone appears
const HUNT_CHANCE_PER_TICK = 1 / 100; // then on average within ~10s
const HUNT_TIMEOUT = 300;

const enum Mission {
    none = 'none',
    hunting = 'hunting',
    carrying = 'carrying',
    dropping = 'dropping',
}

const CAN_START_HUNT_FROM: ReadonlyArray<States> = [
    States.sitIdle,
    States.walkRight,
    States.walkLeft,
    States.runRight,
    States.runLeft,
];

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

    /** Set by the panel so drones can find chickens to pick up. */
    static getPets: (() => IPetType[]) | undefined;
    private mission: Mission = Mission.none;
    private target: Chicken | undefined;
    private missionTicks = 0;
    private huntCooldown = FIRST_HUNT_COOLDOWN;
    private carryDirection = 1;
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

    /** Normal flying speed, ignoring the ball-chase boost. */
    private get cruiseSpeed(): number {
        return super.speed;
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

    get canSwipe(): boolean {
        return this.mission === Mission.none && super.canSwipe;
    }

    get canChase(): boolean {
        return this.mission === Mission.none && super.canChase;
    }

    // ---- Chicken abduction -------------------------------------------------

    private get spriteWidth(): number {
        return this.calculateSpriteWidth(this.size);
    }

    private get centerX(): number {
        return this.left + this.spriteWidth / 2;
    }

    private get maxLeft(): number {
        return Math.floor(window.innerWidth * 0.95) - this.spriteWidth;
    }

    /** Drone altitude at which the claw holds the chicken at `chickenBottom`. */
    private altitudeForChickenAt(chicken: Chicken, chickenBottom: number) {
        return (
            chickenBottom +
            chicken.height * CHICKEN_GRIP -
            this.spriteHeight * CLAW_HEIGHT
        );
    }

    private targetStillExists(): boolean {
        return (
            this.target !== undefined &&
            (Drone.getPets?.() ?? []).includes(this.target)
        );
    }

    private maybeStartHunt() {
        if (this.huntCooldown > 0) {
            this.huntCooldown--;
            return;
        }
        if (
            !Drone.getPets ||
            !CAN_START_HUNT_FROM.includes(this.currentStateEnum) ||
            this.holdState !== undefined ||
            Math.random() >= HUNT_CHANCE_PER_TICK
        ) {
            return;
        }
        this.beginHunt(Drone.getPets());
    }

    /**
     * Send a drone after a chicken right now (the toolbar button). Returns a
     * message explaining why nothing happened, or undefined on success.
     */
    static startHunt(pets: IPetType[]): string | undefined {
        const drones = pets.filter((pet): pet is Drone => pet instanceof Drone);
        if (drones.length === 0) {
            return 'There is no drone to send out. Add a drone pet first! 🚁';
        }
        if (!pets.some((pet) => pet instanceof Chicken)) {
            return 'There is no chicken to hunt. Add a chicken pet first! 🐔';
        }
        const drone = drones.find((d) => d.mission === Mission.none);
        if (!drone) {
            return undefined; // already on it
        }
        if (!drone.beginHunt(pets)) {
            return 'All the chickens are busy right now, try again in a moment. 🐔';
        }
        return undefined;
    }

    /** Pick the closest available chicken and go after it. */
    private beginHunt(pets: IPetType[]): boolean {
        const chickens = pets.filter(
            (pet): pet is Chicken =>
                pet instanceof Chicken && pet.canBeAbducted,
        );
        if (chickens.length === 0) {
            return false;
        }
        chickens.sort(
            (a, b) =>
                Math.abs(a.left - this.left) - Math.abs(b.left - this.left),
        );
        this.target = chickens[0];
        this.mission = Mission.hunting;
        this.missionTicks = 0;
        this.holdState = undefined;
        this.holdStateEnum = undefined;
        this.target.startFleeing(this);
        return true;
    }

    private endMission(cooldownTicks: number) {
        this.mission = Mission.none;
        this.target = undefined;
        this.huntCooldown = cooldownTicks;
        this.altitudeTarget = undefined;
        this.holdState = undefined;
        this.holdStateEnum = undefined;
        this.currentStateEnum = States.sitIdle;
        this.currentState = resolveState(States.sitIdle, this);
    }

    private moveTowards(
        x: number,
        bottom: number,
        hSpeed: number,
        vSpeed: number,
    ) {
        const dx = x - this.centerX;
        const stepX = Math.sign(dx) * Math.min(Math.abs(dx), hSpeed);
        // During a mission the claw (centre) may reach the very edges of the
        // panel, so half the drone can stick out past the side.
        const half = this.spriteWidth / 2;
        this.positionLeft(
            Math.min(
                window.innerWidth - half,
                Math.max(-half, this.left + stepX),
            ),
        );
        if (stepX > 0.5) {
            this.faceRight();
        } else if (stepX < -0.5) {
            this.faceLeft();
        }
        const target = this.clampAltitude(bottom);
        const dy = target - this.bottom;
        this.positionBottom(
            this.bottom + Math.sign(dy) * Math.min(Math.abs(dy), vSpeed),
        );
    }

    private holdChicken(chicken: Chicken) {
        const wiggle = Math.round((Math.random() - 0.5) * 4);
        chicken.positionLeft(this.centerX - chicken.width / 2 + wiggle);
        chicken.positionBottom(
            this.bottom +
                this.spriteHeight * CLAW_HEIGHT -
                chicken.height * CHICKEN_GRIP,
        );
        // Flail around
        if (Math.random() < 0.15) {
            if (Math.random() < 0.5) {
                chicken.faceLeft();
            } else {
                chicken.faceRight();
            }
        }
    }

    /** Runs the abduction; returns true while it is in control of the drone. */
    private runMission(): boolean {
        if (this.mission === Mission.none) {
            return false;
        }
        const chicken = this.target;
        if (!chicken || !this.targetStillExists()) {
            this.endMission(300);
            return false;
        }
        this.missionTicks++;

        switch (this.mission) {
            case Mission.hunting: {
                if (chicken.panic !== ChickenPanic.fleeing) {
                    this.endMission(300);
                    return false;
                }
                if (this.missionTicks > HUNT_TIMEOUT) {
                    chicken.calmDown();
                    this.showSpeechBubble('😤', 1500);
                    this.endMission(600);
                    return false;
                }
                // Always a bit faster than the fleeing chicken
                const hSpeed = Math.min(
                    14,
                    Math.max(this.cruiseSpeed * 2, chicken.speed * 1.6 + 2),
                );
                const chickenX = chicken.left + chicken.width / 2;
                const grabAltitude = this.clampAltitude(
                    this.altitudeForChickenAt(chicken, chicken.bottom),
                );
                const distance = Math.abs(chickenX - this.centerX);
                // Swoop down as it closes in
                const approachAltitude =
                    grabAltitude + Math.min(distance * 0.6, 160);
                this.setAnimation('run');
                this.moveTowards(chickenX, approachAltitude, hSpeed, hSpeed);
                if (
                    Math.abs(chickenX - this.centerX) < 12 &&
                    this.bottom - grabAltitude < 6
                ) {
                    this.mission = Mission.carrying;
                    this.missionTicks = 0;
                    this.carryDirection = Math.random() < 0.5 ? -1 : 1;
                    this.altitudeTarget = undefined;
                    chicken.grab();
                    this.holdChicken(chicken);
                }
                return true;
            }
            case Mission.carrying: {
                if (chicken.struggle()) {
                    // Wriggled free and is falling
                    this.endMission(300 + Math.random() * 300);
                    return false;
                }
                const lowest = this.altitudeForChickenAt(
                    chicken,
                    this.floor + 20,
                );
                if (
                    this.altitudeTarget === undefined ||
                    Math.abs(this.bottom - this.altitudeTarget) < 3
                ) {
                    this.altitudeTarget =
                        lowest + Math.random() * (this.ceiling - lowest);
                }
                const step = this.cruiseSpeed * 1.4;
                if (this.left + step >= this.maxLeft) {
                    this.carryDirection = -1;
                } else if (this.left - step <= 0) {
                    this.carryDirection = 1;
                }
                this.setAnimation('carry');
                this.moveTowards(
                    this.centerX + this.carryDirection * step,
                    this.altitudeTarget,
                    step,
                    Math.max(1, this.cruiseSpeed * 0.8),
                );
                this.holdChicken(chicken);
                if (this.missionTicks > 150 + Math.random() * 150) {
                    this.mission = Mission.dropping;
                    this.missionTicks = 0;
                }
                return true;
            }
            case Mission.dropping: {
                // Come down low and let go
                const dropAltitude = this.altitudeForChickenAt(
                    chicken,
                    this.floor + 25,
                );
                this.setAnimation('carry');
                this.moveTowards(
                    this.centerX + this.carryDirection,
                    dropAltitude,
                    1,
                    Math.max(2, this.cruiseSpeed),
                );
                this.holdChicken(chicken);
                if (
                    this.bottom - Math.max(dropAltitude, this.floor) < 2 ||
                    this.missionTicks > 100
                ) {
                    chicken.release();
                    this.showSpeechBubble('beep! 😇', 1500);
                    this.endMission(300 + Math.random() * 300);
                }
                return true;
            }
        }
        return false;
    }

    nextFrame() {
        if (this.runMission()) {
            return;
        }
        this.maybeStartHunt();
        if (this.mission !== Mission.none) {
            return;
        }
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
