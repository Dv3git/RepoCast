import { describe, expect, it } from 'vitest';
import { publicOrigin } from '@/lib/origin';

const req = (headers: Record<string, string>) => new Request('http://localhost:3000/api/x', { headers });

describe('publicOrigin', () => {
  it('usa la URL pública configurada aunque el servidor se vea a sí mismo como localhost', () => {
    expect(publicOrigin(req({ host: 'localhost:3000' }), 'https://repocast.example.com/')).toBe('https://repocast.example.com');
  });

  it('sin URL configurada, usa las cabeceras del proxy', () => {
    expect(publicOrigin(req({ host: 'interno:3000', 'x-forwarded-host': 'repocast.example.com', 'x-forwarded-proto': 'https' }), '')).toBe('https://repocast.example.com');
  });

  it('en local, la cabecera Host', () => {
    expect(publicOrigin(req({ host: 'localhost:3001' }), '')).toBe('http://localhost:3001');
  });
});
