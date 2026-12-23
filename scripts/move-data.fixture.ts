export const UNUSED = "55555555-5555-4555-8555-555555555555";

export const SEED_PLAYERS = [
  "11111111-1111-4111-8111-111111111111",
  "22222222-2222-4222-8222-222222222222",
  "33333333-3333-4333-8333-333333333333",
  "44444444-4444-4444-8444-444444444444",
  "66666666-6666-4666-8666-666666666666",
  "77777777-7777-4777-8777-777777777777",
  "88888888-8888-4888-8888-888888888888",
  "99999999-9999-4999-8999-999999999999",
  "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
  "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
  "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
];

export const TABLE_COUNTS = {
  cats: 2,
  cat_players: 3,
  bowel_movements: 2,
  weight_records: 1,
  fluid_injections: 1,
  vomit_records: 1,
  bloodwork_records: 1,
  health_advice: 1,
  health_advice_bloodwork_records: 1,
  bloodwork_jobs: 1,
  conversations: 1,
  messages: 2,
};

export const SEED_SQL = `
insert into app_auth.players (id,email,name,email_verified,avatar_url,created_at,updated_at) values ('11111111-1111-4111-8111-111111111111','access@example.test','access',true,'https://example.test/a.png','2025-01-02 03:04:05.123456+08','2025-02-03 04:05:06.654321+00'),('22222222-2222-4222-8222-222222222222','helper@example.test','helper',false,null,'2025-01-02 03:04:05.123456+08','2025-02-03 04:05:06.654321+00'),('33333333-3333-4333-8333-333333333333','former@example.test','former',false,null,'2025-01-02 03:04:05.123456+08','2025-02-03 04:05:06.654321+00'),('44444444-4444-4444-8444-444444444444','chip@example.test','chip',false,null,'2025-01-02 03:04:05.123456+08','2025-02-03 04:05:06.654321+00'),('55555555-5555-4555-8555-555555555555','unused@example.test','unused',false,null,'2025-01-02 03:04:05.123456+08','2025-02-03 04:05:06.654321+00'),('66666666-6666-4666-8666-666666666666','measure@example.test','measure',false,null,'2025-01-02 03:04:05.123456+08','2025-02-03 04:05:06.654321+00'),('77777777-7777-4777-8777-777777777777','inject@example.test','inject',false,null,'2025-01-02 03:04:05.123456+08','2025-02-03 04:05:06.654321+00'),('88888888-8888-4888-8888-888888888888','vomit@example.test','vomit',false,null,'2025-01-02 03:04:05.123456+08','2025-02-03 04:05:06.654321+00'),('99999999-9999-4999-8999-999999999999','blood@example.test','blood',false,null,'2025-01-02 03:04:05.123456+08','2025-02-03 04:05:06.654321+00'),('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','advice@example.test','advice',false,null,'2025-01-02 03:04:05.123456+08','2025-02-03 04:05:06.654321+00'),('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','job@example.test','job',false,null,'2025-01-02 03:04:05.123456+08','2025-02-03 04:05:06.654321+00'),('cccccccc-cccc-4ccc-8ccc-cccccccccccc','talk@example.test','talk',false,null,'2025-01-02 03:04:05.123456+08','2025-02-03 04:05:06.654321+00'),('dddddddd-dddd-4ddd-8ddd-dddddddddddd','bowel@example.test','bowel',false,null,'2025-01-02 03:04:05.123456+08','2025-02-03 04:05:06.654321+00');
insert into app_auth.player_grants (id,player_id,rule) values (gen_random_uuid(),'11111111-1111-4111-8111-111111111111','catCare.access'),(gen_random_uuid(),'55555555-5555-4555-8555-555555555555','weather.access');
insert into cat_care.cats (id,name,birthdate,notes,archived_at,chip_player_id,created_at) values
 ('e0000000-0000-4000-8000-000000000001','咪一','2019-03-04','密語',null,'44444444-4444-4444-8444-444444444444','2025-05-02 01:02:03.999999+00'),('e0000000-0000-4000-8000-000000000002','咪二','2015-01-01','封存','2025-05-01 00:00:00.000001+00','44444444-4444-4444-8444-444444444444','2025-05-02 01:02:03.999999+00');
insert into cat_care.cat_players (cat_id,player_id) values ('e0000000-0000-4000-8000-000000000001','11111111-1111-4111-8111-111111111111'),('e0000000-0000-4000-8000-000000000001','22222222-2222-4222-8222-222222222222'),('e0000000-0000-4000-8000-000000000002','11111111-1111-4111-8111-111111111111');
insert into cat_care.bowel_movements (id,cat_id,recorded_by,recorded_at,stool_type,is_abnormal,notes,created_at) values
 ('f0000000-0000-4000-8000-000000000001','e0000000-0000-4000-8000-000000000001','dddddddd-dddd-4ddd-8ddd-dddddddddddd','2025-05-01 00:00:00.000001+00','soft',true,'密語','2025-05-02 01:02:03.999999+00'),('f0000000-0000-4000-8000-000000000002','e0000000-0000-4000-8000-000000000002','33333333-3333-4333-8333-333333333333','2025-05-01 00:00:00.000001+00','normal',false,'密語','2025-05-02 01:02:03.999999+00');
insert into cat_care.weight_records (id,cat_id,measured_by,measured_at,weight_grams,method,notes,created_at) values ('f0000000-0000-4000-8000-000000000003','e0000000-0000-4000-8000-000000000002','66666666-6666-4666-8666-666666666666','2025-05-01 00:00:00.000001+00',4200,'catScale','密語','2025-05-02 01:02:03.999999+00');
insert into cat_care.fluid_injections (id,cat_id,injected_by,injected_at,site,site_other,volume_ml,fluid_type,fluid_type_other,notes,created_at) values ('f0000000-0000-4000-8000-000000000004','e0000000-0000-4000-8000-000000000002','77777777-7777-4777-8777-777777777777','2025-05-01 00:00:00.000001+00','other','背',100,'other','林格','密語','2025-05-02 01:02:03.999999+00');
insert into cat_care.vomit_records (id,cat_id,recorded_by,recorded_at,vomit_type,vomit_type_other,notes,created_at) values ('f0000000-0000-4000-8000-000000000005','e0000000-0000-4000-8000-000000000002','88888888-8888-4888-8888-888888888888','2025-05-01 00:00:00.000001+00','other','泡沫','密語','2025-05-02 01:02:03.999999+00');
insert into cat_care.bloodwork_records (id,cat_id,recorded_by,recorded_at,status,"glu","crea","bun","bun_crea","tp","alb","glob","alb_glob","alt","alkp","fpl","na","k","na_k","cl","osm_calc","tt4","wbc","lym","mono","gran","lym_percent","mon_percent","gra_percent","hgb","hct","rbc","mcv","mch","mchc","rdw_percent","rdwa","plt","mpv",created_at) values
 ('f0000000-0000-4000-8000-000000000006','e0000000-0000-4000-8000-000000000002','99999999-9999-4999-8999-999999999999','2025-05-01 00:00:00.000001+00','confirmed',0.1,1.1,2.1,3.1,4.1,5.1,6.1,7.1,8.1,9.1,10.1,11.1,12.1,13.1,14.1,15.1,16.1,17.1,18.1,19.1,20.1,21.1,22.1,23.1,24.1,25.1,26.1,27.1,28.1,29.1,30.1,31.1,32.1,33.1,'2025-05-02 01:02:03.999999+00');
insert into cat_care.health_advice (id,requested_by,advice,created_at) values ('f0000000-0000-4000-8000-000000000007','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','{"abnormalFindings":["密語"],"possibleCauses":[],"recommendedActions":["回診"]}','2025-05-02 01:02:03.999999+00');
insert into cat_care.health_advice_bloodwork_records (health_advice_id,bloodwork_record_id) values ('f0000000-0000-4000-8000-000000000007','f0000000-0000-4000-8000-000000000006');
insert into cat_care.bloodwork_jobs (id,cat_id,requested_by,status,bloodwork_record_id,created_at,updated_at) values ('f0000000-0000-4000-8000-000000000008','e0000000-0000-4000-8000-000000000002','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','success','f0000000-0000-4000-8000-000000000006','2025-05-01 00:00:00.000001+00','2025-05-02 01:02:03.999999+00');
insert into cat_care.conversations (id,cat_id,created_by,created_at) values ('f0000000-0000-4000-8000-000000000009','e0000000-0000-4000-8000-000000000002','cccccccc-cccc-4ccc-8ccc-cccccccccccc','2025-05-02 01:02:03.999999+00');
insert into cat_care.messages (id,conversation_id,role,content,created_at) values ('f0000000-0000-4000-8000-000000000010','f0000000-0000-4000-8000-000000000009','user','密語','2025-05-01 00:00:00.000001+00'),('f0000000-0000-4000-8000-000000000011','f0000000-0000-4000-8000-000000000009','assistant','回覆密語','2025-05-02 01:02:03.999999+00');
`;
