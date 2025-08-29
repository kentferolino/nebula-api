import { WinstonModuleOptions } from 'nest-winston';
import * as winston from 'winston';

const formatMessage = (message: unknown): string => {
  if (message === null || message === undefined) {
    return '';
  }
  if (typeof message === 'string') {
    return message;
  }
  if (typeof message === 'number' || typeof message === 'boolean') {
    return String(message);
  }
  return JSON.stringify(message);
};

export const winstonConfig: WinstonModuleOptions = {
  transports: [
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.colorize(),
        winston.format.printf((info) => {
          const timestamp = (info.timestamp as string) || '';
          const level = info.level || '';
          const message = formatMessage(info.message);
          const context = (info.context as string) || '';
          const trace = (info.trace as string) || '';

          return `${timestamp} [${context}] ${level}: ${message}${
            trace ? `\n${trace}` : ''
          }`;
        }),
      ),
    }),
    ...(process.env.NODE_ENV === 'production'
      ? [
          new winston.transports.File({
            filename: 'logs/error.log',
            level: 'error',
            format: winston.format.json(),
          }),
          new winston.transports.File({
            filename: 'logs/combined.log',
            format: winston.format.json(),
          }),
        ]
      : []),
  ],
  level: process.env.LOG_LEVEL || 'debug',
};
