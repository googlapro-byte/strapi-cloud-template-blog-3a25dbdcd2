import pino from 'pino';
import { config } from './config.js';

const base = pino({
  level: config.log.level,
  transport:
    process.env.NODE_ENV === 'production'
      ? undefined
      : {
          target: 'pino-pretty',
          options: {
            colorize: true,
            translateTime: 'HH:MM:ss.l',
            ignore: 'pid,hostname',
          },
        },
});

export const logger = base;
export const childLogger = (scope, bindings = {}) => base.child({ scope, ...bindings });
