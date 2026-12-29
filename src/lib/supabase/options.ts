import { env } from '../env';

/**
 * Cookies сесії читає і браузер (запити до бази йдуть із нього), тому вони не HttpOnly.
 * На https надсилаються лише захищеним зʼєднанням.
 */
export const cookieOptions = { secure: env.appUrl?.startsWith('https:') ?? false };
