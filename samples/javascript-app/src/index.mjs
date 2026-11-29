// Minimal application code so the sample looks like a real project.
// The PoC never runs this file; it is only syntax-checked during "build".
// It passes no untrusted input to any dependency.
import minimist from 'minimist';
import _ from 'lodash';

export const parseOptions = (argv) => _.pick(minimist(argv), ['name', 'verbose']);
