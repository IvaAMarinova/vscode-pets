import { PetColor } from '../../common/types';
import { BasePetType } from '../basepettype';
import { States } from '../states';

export class Lion extends BasePetType {
    label = 'lion';
    static possibleColors = [PetColor.golden];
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
                    States.roll,
                ],
            },
            {
                state: States.runRight,
                possibleNextStates: [
                    States.sitIdle,
                    States.lie,
                    States.walkLeft,
                    States.runLeft,
                    States.roll,
                ],
            },
            {
                state: States.walkLeft,
                possibleNextStates: [
                    States.sitIdle,
                    States.lie,
                    States.walkRight,
                    States.runRight,
                    States.roll,
                ],
            },
            {
                state: States.runLeft,
                possibleNextStates: [
                    States.sitIdle,
                    States.lie,
                    States.walkRight,
                    States.runRight,
                    States.roll,
                ],
            },
            {
                state: States.roll,
                possibleNextStates: [
                    States.sitIdle,
                    States.walkRight,
                    States.walkLeft,
                    States.runRight,
                    States.runLeft,
                ],
            },
            {
                state: States.chase,
                possibleNextStates: [States.idleWithBall],
            },
            {
                state: States.idleWithBall,
                possibleNextStates: [States.sitIdle, States.lie],
            },
        ],
    };
    get emoji(): string {
        return '🦁';
    }
    get hello(): string {
        return `*tiny mew-roar*`;
    }
}

export const LION_NAMES: ReadonlyArray<string> = [
    'Simba',
    'Leo',
    'Nala',
    'Sunny',
    'Mufasa',
    'Goldie',
    'Biscuit',
    'Honey',
    'Cubby',
    'Rory',
    'Sandy',
    'Pumpkin',
    'Ginger',
    'Mango',
    'Kiara',
];
