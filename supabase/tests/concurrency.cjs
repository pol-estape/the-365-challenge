// Només en un PostgreSQL local d'un sol ús amb Auth, migracions i seed.sql.
// Requereix el client pg instal·lat fora del projecte. Es conserven les files.
const { Client } = require('pg')
const assert = require('node:assert/strict')
const { randomUUID } = require('node:crypto')

async function test() {
  const database = process.argv[2]
  assert.match(database || '', /^game[0-9]+$/, 'Cal una base local de proves game<dígits>')
  const clients = Array.from({ length: 3 }, () => new Client({ host: '127.0.0.1', database }))
  const [setup, first, second] = clients
  await Promise.all(clients.map((c) => c.connect()))
  try {
    const { rows: [{ y }] } = await setup.query("select extract(year from now() at time zone 'Europe/Madrid')::int y")
    const people = [randomUUID(), randomUUID(), randomUUID()]
    const id = randomUUID()
    await setup.query('begin')
    await setup.query('insert into public.seasons select $1,make_date($1,1,1),make_date($1,12,31),10,5 on conflict do nothing', [y])
    for (const p of people) {
      await setup.query('insert into auth.users(id) values($1)', [p])
      await setup.query("insert into public.participants(id,name,username,initials,color) values($1,$1,replace($1,'-',''),'T','blue')", [p])
      await setup.query('insert into competition_private.accounts values($1,$2)', [p,p])
      await setup.query('insert into public.season_participants(season_year,participant_id) values($1,$2)', [y,p])
    }
    await setup.query(`insert into public.challenges values
      ($1,$2,$3,1,'esport','Prova','D','N','record','s',false,15)`, [y,id,people[1]])
    await setup.query('commit')
    for (const [i,c] of clients.entries()) {
      await c.query('set role authenticated')
      await c.query("select set_config('request.jwt.claims',$1,false)", [JSON.stringify({ sub: people[i], is_anonymous: false, role: 'authenticated' })])
    }
    for (const agreement of [true,false]) {
      const result = randomUUID()
      await setup.query("select public.submit_result($1,$2,clock_timestamp(),10,null,null,'',$3,'{}','{}',$4)", [y,id,people.slice(1),result])
      const review = 'select public.review_result($1,$2,$3,$4,false)'
      await first.query('begin')
      await first.query(review, [y,result,true,null])
      const pending = second.query(review, [y,result,agreement,agreement ? null : 'Desacord'])
      const { rows: [lock] } = await first.query(
        'select pg_backend_pid() = any(pg_blocking_pids($1)) as waiting from pg_sleep(0.15)', [second.processID])
      await first.query('commit')
      await pending
      assert.equal(lock.waiting, true, 'La segona sessió ha d’esperar la primera')
      const { rows: [state] } = await setup.query(`select disputed,
        (select count(*)::int from public.reviews where attempt_id=$1) votes,
        (select count(*)::int from public.challenge_activity where challenge_id=$2 and is_conquest) conquests
        from public.validations where attempt_id=$1`, [result,id])
      assert.deepEqual(state, { disputed: !agreement, votes: 2, conquests: 1 })
    }
    console.log('Validacions simultànies concordants i oposades correctes.')
  } finally {
    await Promise.all(clients.map((c) => c.end()))
  }
}
test().catch((error) => { console.error(error); process.exitCode = 1 })
