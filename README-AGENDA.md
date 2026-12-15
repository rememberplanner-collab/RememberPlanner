# Atualização — Agenda de Hoje

A tela `today` foi redesenhada para ter uma agenda diária moderna inspirada na referência enviada.

## Recursos

- Cabeçalho com dia, data e mês em destaque.
- Linha do tempo das 07:00 às 21:00.
- Botão **Adicionar** no cabeçalho.
- Botão `+` em cada horário para criar compromisso diretamente naquele horário.
- Modal moderno para criar/editar compromisso com:
  - título;
  - descrição;
  - dia;
  - horário de início;
  - horário de fim;
  - categoria/ícone.
- Clique em um compromisso para editar.
- Exclusão de compromisso pelo modal de edição.
- Persistência usando os endpoints existentes do Spring Boot:
  - `GET /api/dashboard/today`
  - `POST /api/events`
  - `PUT /api/events/{id}`
  - `DELETE /api/events/{id}`
- Prioridades e frase do dia no topo da agenda.
- Layout responsivo para telas menores.
