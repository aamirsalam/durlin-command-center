import { norm } from './text'
test('norm', () => expect(norm('  KSITM   Trivandrum ')).toBe('ksitm trivandrum'))
