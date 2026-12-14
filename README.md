# Planner de Vida — Full Stack funcional

Este pacote contém uma versão integrada do projeto com:

- Angular 22.2
- Spring Boot 3.5.16
- Java 21
- PostgreSQL
- JPA/Hibernate
- Flyway
- API REST
- Dashboard conectado ao banco

## Estrutura

```text
Planner vida/                  # backend Spring Boot
planner-de-vida-frontend/      # frontend Angular
```

As pastas de features do frontend continuam exatamente com os nomes usados no projeto:

```text
goals
habits
life-wheel
metric
monthly-planner
notes
today
weekly-planner
```

## Correções aplicadas nesta versão

- Corrigidos os nomes dos arquivos dos controllers para corresponder às classes públicas: `MetricEntryController.java` e `LifeWheelScoreController.java`.
- Adicionado `java.time.LocalDate` nos controllers que usam `LocalDate`.
- Removidas chamadas `setId(null)` dos endpoints de criação; os IDs são gerados pelo PostgreSQL/JPA.
- Adicionado `eventRange()` no `ApiService`, usado pelas telas Semana e Mês.
- Removido o `DatePipe` não utilizado da tela Hoje.
- Ajustada a geração de datas do frontend para usar a data local, evitando mudança de dia por conversão para UTC.

## 1. Banco PostgreSQL

Crie o banco:

```sql
CREATE DATABASE planner_de_vida;
```

Por padrão a aplicação usa:

```text
host: localhost
port: 5432
database: planner_de_vida
user: postgres
password: definida na variável `DB_PASSWORD` (obrigatória)
```

Configure `DB_PASSWORD` no ambiente antes de iniciar o backend. Na IntelliJ, abra
**Run → Edit Configurations → Environment variables** e informe, por exemplo,
`DB_PASSWORD=postgres`. O arquivo `.env.example` serve como referência e não é
carregado automaticamente pelo Spring Boot.

As migrations criam as tabelas e um usuário inicial `Ana`.

## 2. Backend

Abra a pasta:

```text
Planner vida
```

e execute pela IntelliJ ou Maven:

```bash
mvn spring-boot:run
```

API:

```text
http://localhost:8080
```

Dashboard:

```text
GET http://localhost:8080/api/dashboard/today
```

## 3. Frontend

Abra:

```text
planner-de-vida-frontend
```

e execute:

```bash
npm install
ng serve
```

Depois:

```text
http://localhost:4200/today
```

## O que já está conectado

A tela Hoje lê do PostgreSQL através da API:

- agenda
- prioridades
- metas do dia
- hábitos
- medicamentos
- métricas
- lembretes
- roda da vida

Também há CRUD básico para:

- metas
- hábitos
- notas
- medicamentos
- eventos
- métricas
- lembretes
- prioridades
- metas diárias
- roda da vida

## Autenticação

As rotas da API exigem uma sessão válida. O usuário é identificado pelo token
enviado no cabeçalho `Authorization: Bearer ...`; não há fallback para um
usuário padrão quando a sessão estiver ausente ou inválida.


## IMPORTANTE AO INTEGRAR COM O PROJETO QUE VOCÊ ENVIOU

O seu projeto original já possui uma migration Flyway `V1__create_users_and_categories.sql`.
**Mantenha essa V1 no backend original.**

A migration nova deste pacote é `V2__create_planner_tables.sql` e cria uma tabela própria `planner_users`, então ela não depende da estrutura da sua tabela `users` antiga.

Para atualizar sem perder o que já está funcionando:

1. Mantenha o `src/main/resources/db/migration/V1__create_users_and_categories.sql` original.
2. Copie a V2 deste pacote para a mesma pasta de migrations.
3. Copie as classes Java deste pacote para `com.plannerdavida.plannerdavida`.
4. Atualize `pom.xml` e `application.yml`.
5. No frontend, substitua o conteúdo de `src/app` pelos arquivos deste pacote.
6. Mantenha os nomes das pastas `goals`, `habits`, `life-wheel`, `metric`, `monthly-planner`, `notes`, `today` e `weekly-planner`.

Não é necessário apagar o banco.
Na primeira inicialização, o Flyway executará a V2 e criará as tabelas funcionais.
