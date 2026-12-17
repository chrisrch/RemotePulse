import { Role } from "@apps/dto/user";
import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { ROLES_KEY } from "./decorators";
import { JwtPayload } from "@apps/index";

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) { }

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<Role[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!required || required.length === 0)
      return true;

    const request = context.switchToHttp().getRequest<{ user?: JwtPayload }>();
    if (!request.user)
      throw new ForbiddenException('No authenticated user');
    if (!required.includes(request.user.role)) {
      throw new ForbiddenException('You do not have permission to access this resource');
    }
    return true;
  }
}
