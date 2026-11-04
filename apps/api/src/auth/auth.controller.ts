import { Body, Controller, Get, Post, Req, Res, UnauthorizedException, UseGuards } from '@nestjs/common';
import type { Request, Response } from 'express';
import { AuthService } from './auth.service';
import { LoginDto, RegisterDto, VerifyDto } from './auth.dto';
import { SessionGuard, SessionRequest } from './session.guard';

const cookieName = 'pesalinc_session';
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}
  @Post('register') async register(@Body() body: RegisterDto, @Res({ passthrough: true }) res: Response) {
    const result = await this.auth.register(body);
    const maxAge = Math.floor((result.expiresAt.getTime() - Date.now()) / 1000);
    res.setHeader('Set-Cookie', `${cookieName}=${result.rawToken}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAge}${process.env.NODE_ENV === 'production' ? '; Secure' : ''}`);
    const { rawToken, expiresAt, ...safe } = result;
    return safe;
  }
  @Post('login') async login(@Body() body: LoginDto, @Res({ passthrough: true }) res: Response) {
    const result = await this.auth.login(body.email, body.password);
    const maxAge = Math.floor((result.expiresAt.getTime() - Date.now()) / 1000);
    res.setHeader('Set-Cookie', `${cookieName}=${result.rawToken}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAge}${process.env.NODE_ENV === 'production' ? '; Secure' : ''}`);
    return { user: result.user };
  }
  @UseGuards(SessionGuard) @Post('verify/email') verifyEmail(@Req() req: SessionRequest, @Body() body: VerifyDto) { return this.auth.verify(req.user.id, 'EMAIL', body.code); }
  @UseGuards(SessionGuard) @Post('verify/phone') verifyPhone(@Req() req: SessionRequest, @Body() body: VerifyDto) { return this.auth.verify(req.user.id, 'PHONE', body.code); }
  @UseGuards(SessionGuard) @Get('me') me(@Req() req: SessionRequest) { return { id:req.user.id, fullName:req.user.fullName, email:req.user.email, phoneE164:req.user.phoneE164, status:req.user.status, roles:req.user.roles.map(r=>r.role) }; }
  @UseGuards(SessionGuard) @Post('logout') async logout(@Req() req: SessionRequest, @Res({ passthrough: true }) res: Response) { if (req.rawToken) await this.auth.logout(req.rawToken); res.setHeader('Set-Cookie', `${cookieName}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${process.env.NODE_ENV === 'production' ? '; Secure' : ''}`); return { loggedOut: true }; }
}
