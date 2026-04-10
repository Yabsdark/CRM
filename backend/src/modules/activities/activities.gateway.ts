import { Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  SubscribeMessage,
  WebSocketGateway,
} from '@nestjs/websockets';
import { Repository } from 'typeorm';
import { Socket } from 'socket.io';
import { User } from '../auth/entities/user.entity';
import { ActivitiesService } from './activities.service';
import { ActivitiesQueryDto } from './dto/activities-query.dto';

type SocketData = { user?: User };

@WebSocketGateway({
  namespace: '/activities',
  cors: {
    origin: process.env.CORS_ORIGIN?.split(',') ?? ['http://localhost:5173'],
    credentials: true,
  },
})
export class ActivitiesGateway implements OnGatewayConnection {
  private readonly log = new Logger(ActivitiesGateway.name);

  constructor(
    private readonly activities: ActivitiesService,
    private readonly jwt: JwtService,
    @InjectRepository(User)
    private readonly users: Repository<User>,
  ) {}

  async handleConnection(client: Socket) {
    const data = client as Socket & { data: SocketData };
    data.data = data.data ?? {};
    try {
      const token =
        (client.handshake.auth?.token as string | undefined) ||
        (client.handshake.query?.token as string | undefined);
      if (!token) {
        client.disconnect(true);
        return;
      }
      const payload = this.jwt.verify<{ sub: string }>(token);
      const user = await this.users.findOne({ where: { id: payload.sub } });
      if (!user) {
        client.disconnect(true);
        return;
      }
      data.data.user = user;
    } catch (e) {
      this.log.warn(`WS auth failed: ${(e as Error).message}`);
      client.disconnect(true);
    }
  }

  @SubscribeMessage('query')
  async handleQuery(
    @ConnectedSocket() client: Socket,
    @MessageBody() raw: unknown,
  ) {
    const data = (client as Socket & { data: SocketData }).data;
    const user = data?.user;
    if (!user) {
      return { ok: false as const, error: 'No autorizado' };
    }
    const dto = plainToInstance(ActivitiesQueryDto, raw ?? {}, {
      enableImplicitConversion: true,
    });
    const errors = await validate(dto, {
      whitelist: true,
      forbidNonWhitelisted: false,
    });
    if (errors.length) {
      return {
        ok: false as const,
        error: 'Parámetros inválidos',
        details: errors.map((e) => e.constraints),
      };
    }
    try {
      const result = await this.activities.findQuery(user, dto);
      return { ok: true as const, ...result };
    } catch (e) {
      this.log.error((e as Error).message);
      return { ok: false as const, error: (e as Error).message };
    }
  }
}
