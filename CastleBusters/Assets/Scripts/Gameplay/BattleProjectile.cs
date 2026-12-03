using UnityEngine;

namespace CastleBusters
{
    [RequireComponent(typeof(Rigidbody))]
    public class BattleProjectile : MonoBehaviour
    {
        private TeamSide _ownerTeam;
        private UnitKind _kind;
        private float _age;
        private bool _detonated;
        private int _pierceCount;

        public void Initialize(TeamSide owner, UnitKind kind)
        {
            _ownerTeam = owner;
            _kind = kind;
            _pierceCount = kind == UnitKind.Wrecker ? 1 : 0;
        }

        private void Update()
        {
            if (_detonated) return;
            _age += Time.deltaTime;
            if (transform.position.y < -3f || Mathf.Abs(transform.position.x) > 25f || _age > 5.0f)
                Finish();
        }

        private void OnCollisionEnter(Collision collision)
        {
            if (_detonated) return;

            var hitUnit = collision.gameObject.GetComponent<CastleUnit>();
            if (hitUnit != null && hitUnit.Team == _ownerTeam)
                return; // Friendly units don't block own shots

            var hitBrick = collision.gameObject.GetComponent<DestructibleBrick>();
            if (hitBrick != null && hitBrick.OwnerTeam == _ownerTeam && _age < 0.35f)
                return;

            if (_kind == UnitKind.Bomber)
            {
                Explode(transform.position, 3.0f, 70f);
                Finish();
                return;
            }

            if (_kind == UnitKind.Archer)
            {
                if (hitUnit != null) hitUnit.TakeDamage(70f);
                if (hitBrick != null) hitBrick.ApplyDamage(36f);
                SpawnImpactSparks(transform.position, Palette.ArcherGreen);
                SynthAudio.Instance?.PlayBlockHit(transform.position, 0.8f);
                Finish();
                return;
            }

            // Wrecker: heavy kinetic smash, pierces 1 wall
            if (hitUnit != null) hitUnit.TakeDamage(60f);
            if (hitBrick != null) hitBrick.ApplyDamage(65f);
            SpawnImpactSparks(transform.position, Palette.WreckerPurple);
            SynthAudio.Instance?.PlayBlockHit(transform.position, 1f);
            CameraRigController.Instance?.AddShake(0.32f);

            if (_pierceCount > 0 && hitBrick != null)
                _pierceCount--;
            else
                Finish();
        }

        private void Explode(Vector3 center, float radius, float damage)
        {
            var hits = Physics.OverlapSphere(center, radius);
            foreach (var c in hits)
            {
                float dist = Vector3.Distance(center, c.transform.position);
                float falloff = Mathf.Clamp01(1f - dist / radius);
                float dmg = damage * Mathf.Max(0.4f, falloff);

                var unit = c.GetComponent<CastleUnit>();
                if (unit != null && unit.Team != _ownerTeam)
                    unit.TakeDamage(dmg);

                var brick = c.GetComponent<DestructibleBrick>();
                if (brick != null && brick.OwnerTeam != _ownerTeam)
                    brick.ApplyDamage(dmg * 1.15f);
            }

            SpawnImpactSparks(center, Palette.BomberOrange, 26);
            SynthAudio.Instance?.PlayCannonFire(center);
            CameraRigController.Instance?.AddShake(0.45f);
        }

        private void SpawnImpactSparks(Vector3 pos, Color color, short count = 14)
        {
            var go = new GameObject("ImpactSparks");
            go.transform.position = pos;
            var ps = go.AddComponent<ParticleSystem>();
            ps.Stop(true, ParticleSystemStopBehavior.StopEmittingAndClear);
            var main = ps.main;
            main.playOnAwake = false;
            main.duration = 0.35f;
            main.loop = false;
            main.startLifetime = 0.4f;
            main.startSpeed = new ParticleSystem.MinMaxCurve(3f, 8f);
            main.startSize = new ParticleSystem.MinMaxCurve(0.18f, 0.35f);
            main.startColor = new ParticleSystem.MinMaxGradient(color, Palette.Accent);
            var em = ps.emission;
            em.rateOverTime = 0f;
            em.SetBursts(new[] { new ParticleSystem.Burst(0f, count) });
            var shape = ps.shape;
            shape.shapeType = ParticleSystemShapeType.Sphere;
            shape.radius = 0.3f;
            var psr = go.GetComponent<ParticleSystemRenderer>();
            if (psr != null && UnityEngine.Rendering.GraphicsSettings.currentRenderPipeline != null)
                psr.sharedMaterial = UnityEngine.Rendering.GraphicsSettings.currentRenderPipeline.defaultMaterial;
            ps.Play();
            Destroy(go, 1.1f);
        }

        private void Finish()
        {
            if (_detonated) return;
            _detonated = true;
            CastleBattleManager.Instance?.NotifyProjectileFinished();
            Destroy(gameObject);
        }
    }
}
