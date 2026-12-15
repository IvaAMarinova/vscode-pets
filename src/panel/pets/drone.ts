import { PetColor } from '../../common/types';
import { BasePetType } from '../basepettype';
import { States } from '../states';

export class Drone extends BasePetType {
    label = 'drone';
    static possibleColors = [PetColor.white];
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
