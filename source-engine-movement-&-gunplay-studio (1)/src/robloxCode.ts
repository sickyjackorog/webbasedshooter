export interface RobloxScript {
  title: string;
  filename: string;
  location: string;
  language: string;
  description: string;
  code: string;
}

export const robloxScripts: RobloxScript[] = [
  {
    title: "1. Advanced Titanfall movement & CS2 Friction Engine",
    filename: "valve_movement.cpp",
    location: "game/server/sdk/valve_movement.cpp",
    language: "cpp",
    description: "Implements CS2/Sourse-standard Friction/AirAccelerate ground movement mechanics, combined with Titanfall-inspired Raycast-based active wallrunning state machines in C++.",
    code: `// ============================================================================
// VALVE SDK - CUSTOM MOVEMENT CONTROLLER 
// Original Engine Context: Source 2 / CGameMovement (C++)
// Includes CS2-style Friction & Acceleration coupled with Titanfall Wallrunning
// ============================================================================

#include "cbase.h"
#include "gamemovement.h"
#include "in_buttons.h"
#include "tier0/vprof.h"

// Define core simulation parameters
#define CS_FRICTION            5.2f     // Standard Ground Friction coefficient
#define CS_ACCELERATION        140.0f   // Ground Acceleration speed
#define MAX_WALK_SPEED         280.0f   // Maximum walk speed (Hammer units per second)
#define ADS_SPEED_COEF         0.50f    // Speed reduction during Aim-Down-Sights

#define WALLRUN_SPEED          340.0f   // Velocity vector parallel to wall tangent
#define WALLRUN_MAX_DURATION   2.8f     // Max clock seconds allowed on a wall 
#define WALL_RAY_DISTANCE      42.0f    // Raycast max extent to detect flat walls

class CValveGameMovement : public CGameMovement
{
public:
    DECLARE_CLASS( CValveGameMovement, CGameMovement );

    CValveGameMovement();
    virtual void PlayerMove( void ) override;

private:
    void RunFriction( void );
    void ApplyGroundAcceleration( Vector& wishdir, float wishspeed, float accel );
    void CheckWallrunState( void );
    bool IsWallAdjacent( Vector& outNormal, int& outSide );
    
    // Core game state trackers
    bool    m_bIsWallrunning;
    int     m_iWallSide;         // 1 = Left side, 2 = Right side
    Vector  m_vecWallNormal;
    float   m_flWallrunFuel;
    float   m_flWallrunTime;
};

CValveGameMovement::CValveGameMovement()
{
    m_bIsWallrunning = false;
    m_iWallSide = 0;
    m_flWallrunFuel = WALLRUN_MAX_DURATION;
    m_flWallrunTime = 0.0f;
}

// ============================================================================
// Core Execution Loop
// ============================================================================
void CValveGameMovement::PlayerMove( void )
{
    VPROF( "CValveGameMovement::PlayerMove" );

    // Unpack command vectors
    Vector vecMoveDir;
    VectorCopy( mv->m_vecVelocity, vecMoveDir );

    // Check Grounded State
    bool bOnGround = ( player->GetGroundEntity() != nullptr );

    if ( bOnGround )
    {
        // Recharge wallrun energy on ground contact
        m_flWallrunFuel = MIN( WALLRUN_MAX_DURATION, m_flWallrunFuel + gpGlobals->frametime * 2.0f );
        m_bIsWallrunning = false;
        
        RunFriction();
    }
    else
    {
        // Preform air/wallrun mechanics in airborne ticks
        CheckWallrunState();
    }

    // Capture User input values
    float forwardmove = mv->m_flForwardMove;
    float sidemove = mv->m_flSideMove;

    Vector forward, right, up;
    AngleVectors( mv->m_vecViewAngles, &forward, &right, &up );

    // Calculate Wish Direction matrix
    Vector wishdir = ( forward * forwardmove ) + ( right * sidemove );
    wishdir.z = 0.0f; // Constrain displacement to flat coordinates 
    float wishspeed = wishdir.NormalizeInPlace();

    // Limit maximum speed if aiming down sights (ADS)
    bool bIsADS = player->GetToggledADS();
    float flSpeedLimit = bIsADS ? ( MAX_WALK_SPEED * ADS_SPEED_COEF ) : MAX_WALK_SPEED;

    if ( wishspeed > flSpeedLimit )
    {
        wishspeed = flSpeedLimit;
    }

    if ( bOnGround )
    {
        ApplyGroundAcceleration( wishdir, wishspeed, CS_ACCELERATION );
    }
    else if ( m_bIsWallrunning )
    {
        // Align velocity along parallel Wall Tangent Plane
        Vector vecWallTangent = CrossProduct( m_vecWallNormal, Vector( 0, 0, 1 ) );
        if ( DotProduct( vecWallTangent, forward ) < 0.0f )
        {
            vecWallTangent = -vecWallTangent;
        }

        // Apply Wallrunning speed while slowly slipping down due to gravity inertia
        float flDownwardsSlip = MAX( -80.0f, 40.0f - ( m_flWallrunTime * 45.0f ) );
        mv->m_vecVelocity = ( vecWallTangent * WALLRUN_SPEED ) + Vector( 0, 0, flDownwardsSlip );
    }
}

// ============================================================================
// CS2 Ground Friction Application
// ============================================================================
void CValveGameMovement::RunFriction( void )
{
    float speed = mv->m_vecVelocity.Length2D();
    if ( speed < 0.1f )
        return;

    float drop = 0.0f;
    float control = ( speed < MAX_WALK_SPEED * 0.3f ) ? MAX_WALK_SPEED * 0.3f : speed;
    
    // Scale friction step with time ticks
    drop += control * CS_FRICTION * gpGlobals->frametime;

    float newspeed = speed - drop;
    if ( newspeed < 0 )
        newspeed = 0;

    if ( newspeed != speed )
    {
        newspeed /= speed;
        mv->m_vecVelocity.x *= newspeed;
        mv->m_vecVelocity.y *= newspeed;
    }
}

// ============================================================================
// Ground Acceleration
// ============================================================================
void CValveGameMovement::ApplyGroundAcceleration( Vector& wishdir, float wishspeed, float accel )
{
    float currentspeed = DotProduct( mv->m_vecVelocity, wishdir );
    float addspeed = wishspeed - currentspeed;

    if ( addspeed <= 0 )
        return;

    float accelspeed = accel * gpGlobals->frametime * wishspeed;
    if ( accelspeed > addspeed )
        accelspeed = addspeed;

    // Apply incremental velocity ticks
    mv->m_vecVelocity += wishdir * accelspeed;
}

// ============================================================================
// Titanfall Wallrunning Raycast Evaluation
// ============================================================================
void CValveGameMovement::CheckWallrunState( void )
{
    Vector vecAdjNormal;
    int iSide = 0;

    if ( m_flWallrunFuel > 0.0f && IsWallAdjacent( vecAdjNormal, iSide ) )
    {
        if ( !m_bIsWallrunning )
        {
            m_bIsWallrunning = true;
            m_flWallrunTime = 0.0f;
            m_vecWallNormal = vecAdjNormal;
            m_iWallSide = iSide;
        }

        m_flWallrunTime += gpGlobals->frametime;
        m_flWallrunFuel = MAX( 0.0f, m_flWallrunFuel - gpGlobals->frametime );
    }
    else
    {
        m_bIsWallrunning = false;
        m_iWallSide = 0;
    }
}

// ============================================================================
// Raycaster implementation to trace parallel walls
// ============================================================================
bool CValveGameMovement::IsWallAdjacent( Vector& outNormal, int& outSide )
{
    trace_t tr;
    Vector vecStart = player->GetAbsOrigin();
    
    Vector forward, right, up;
    AngleVectors( mv->m_vecViewAngles, &forward, &right, &up );

    // Trace Right wall 
    UTIL_TraceLine( vecStart, vecStart + ( right * WALL_RAY_DISTANCE ), MASK_PLAYERSOLID, player, COLLISION_GROUP_NONE, &tr );
    if ( tr.fraction < 1.0f && !tr.allsolid && ( tr.plane.normal.z < 0.2f ) )
    {
        outNormal = tr.plane.normal;
        outSide = 2; // Right side
        return true;
    }

    // Trace Left wall
    UTIL_TraceLine( vecStart, vecStart - ( right * WALL_RAY_DISTANCE ), MASK_PLAYERSOLID, player, COLLISION_GROUP_NONE, &tr );
    if ( tr.fraction < 1.0f && !tr.allsolid && ( tr.plane.normal.z < 0.2f ) )
    {
        outNormal = tr.plane.normal;
        outSide = 1; // Left side
        return true;
    }

    return false;
}
`
  },
  {
    title: "2. Tactical CAR-SMG Firing Engine (Source SDK)",
    filename: "weapon_carsmg.cpp",
    location: "game/server/sdk/weapon_carsmg.cpp",
    language: "cpp",
    description: "Source Engine client/server predicted firearm script executing accurate CAR SMG laser trace lines, dynamic client camera punching, and active recoil damping during zoom view context.",
    code: `// ============================================================================
// VALVE SDK - CAR SMG FIRE ENGINE IMPLEMENTATION
// Original Engine Context: Source / predicted_weapon (C++)
// Handles client punches, tracer lines, and spring calculation
// ============================================================================

#include "cbase.h"
#include "basecombatweapon_shared.h"
#include "fx_sparks.h"
#include "beam_shared.h"

// Define weapons performance variables
#define CAR_FIRE_RATE          0.095f  // Time in seconds between rounds (95ms rate)
#define CAR_SPREAD_COEF        0.024f  // Spray vector base range multiplier
#define CAR_ADS_COEF           0.55f   // 45% recoil reduction when zoomed

// Spring physical limits for smooth procedural return
#define RECOIL_STIFFNESS       160.0f
#define RECOIL_DAMPING         26.0f

class CWeaponCARSMG : public CBaseCombatWeapon
{
public:
    DECLARE_CLASS( CWeaponCARSMG, CBaseCombatWeapon );
    DECLARE_NETWORKCLASS();
    DECLARE_PREDICTABLE();

    CWeaponCARSMG();

    virtual void PrimaryAttack( void ) override;
    virtual void ItemPostFrame( void ) override;
    virtual void UpdateRecoilSpring( float dt );

private:
    float   m_flLastFireTime;
    int     m_iShotCounter;
    
    // Recoil spring vector simulation variables
    Vector  m_vecSpringPosition;
    Vector  m_vecSpringVelocity;
};

// Recoil offset array (CS style spray template)
static const Vector2D g_CAR_SprayPattern[] = 
{
    Vector2D( 0.00f, 0.70f ),
    Vector2D( 0.05f, 1.30f ),
    Vector2D( -0.08f, 1.80f ),
    Vector2D( -0.15f, 2.30f ),
    Vector2D( -0.24f, 2.70f ),
    Vector2D( -0.12f, 2.90f ),
    Vector2D( 0.08f, 3.10f ),
    Vector2D( 0.25f, 3.20f )
};

CWeaponCARSMG::CWeaponCARSMG()
{
    m_flLastFireTime = 0.0f;
    m_iShotCounter = 0;
    m_vecSpringPosition.Init();
    m_vecSpringVelocity.Init();
}

void CWeaponCARSMG::ItemPostFrame( void )
{
    // Update recoil springs behavior on every frame
    UpdateRecoilSpring( gpGlobals->frametime );

    BaseClass::ItemPostFrame();
}

// ============================================================================
// Fire Round primary attack
// ============================================================================
void CWeaponCARSMG::PrimaryAttack( void )
{
    CBasePlayer *pPlayer = ToBasePlayer( GetOwner() );
    if ( !pPlayer )
        return;

    float flCurrentTime = gpGlobals->curtime;
    if ( flCurrentTime - m_flLastFireTime < CAR_FIRE_RATE )
        return;

    m_flLastFireTime = flCurrentTime;

    // Increment Spray index
    int maxIndex = sizeof( g_CAR_SprayPattern ) / sizeof( Vector2D );
    m_iShotCounter = MIN( m_iShotCounter + 1, maxIndex );

    WeaponSound( SINGLE );

    // Get current field of view zoom / ADS
    bool bIsADS = pPlayer->GetToggledADS();
    float flRecoilScale = bIsADS ? CAR_ADS_COEF : 1.0f;

    // Extract angles
    Vector vecAiming;
    pPlayer->EyeVectors( &vecAiming );

    // Apply spray coordinates to spring force velocity
    Vector2D vecOffsets = g_CAR_SprayPattern[m_iShotCounter - 1];
    
    // Add custom recoil kick to velocity
    m_vecSpringVelocity.x += vecOffsets.y * 3.4f * flRecoilScale;  // Pitch recoil axis
    m_vecSpringVelocity.y += vecOffsets.x * 2.2f * flRecoilScale;  // Yaw recoil axis

    // Calculate bullet tracing coordinates
    Vector vecSrc = pPlayer->Weapon_ShootPosition();
    Vector vecEnd = vecSrc + ( vecAiming * 8192.0f ); // Extends to far plane

    trace_t tr;
    UTIL_TraceLine( vecSrc, vecEnd, MASK_SHOT, pPlayer, COLLISION_GROUP_NONE, &tr );

    // Draw Laser Tracers on weapon fire
    if ( tr.fraction < 1.0f )
    {
        // Emit high-tech fluorescent laser beam
        CBroadcastRecipientFilter filter;
        te->BeamPoints( filter, 0.0f, 
            &vecSrc, &tr.endpos, 
            PrecacheModel("sprites/laserbeam.vmt"), 
            0, 0, 1, 0.08f, 1.2f, 1.2f, 
            2, 0.1f, 0, 240, 255, 230, 220 
        );

        // Draw impact point flash sparks
        g_pEffects->Sparks( tr.endpos, 2, 2, &tr.plane.normal );
    }

    // Apply punch angles directly to active camera
    QAngle punchDiff( -m_vecSpringPosition.x * 0.12f, m_vecSpringPosition.y * 0.12f, 0.0f );
    pPlayer->ViewPunch( punchDiff );
}

// ============================================================================
// Hook Spring Updates
// ============================================================================
void CWeaponCARSMG::UpdateRecoilSpring( float dt )
{
    // Apply spring physical calculations (f = -kx - cv)
    Vector vecForce = ( -m_vecSpringPosition * RECOIL_STIFFNESS );
    Vector vecFriction = ( m_vecSpringVelocity * RECOIL_DAMPING );
    
    Vector vecAcceleration = vecForce - vecFriction;

    m_vecSpringVelocity += vecAcceleration * dt;
    m_vecSpringPosition += m_vecSpringVelocity * dt;

    // Decay shot counter if owner stops clicking
    if ( gpGlobals->curtime - m_flLastFireTime > CAR_FIRE_RATE * 1.8f )
    {
        m_iShotCounter = 0;
    }
}
`
  },
  {
    title: "3. Heavy AK-47 Firing Engine (Source SDK)",
    filename: "weapon_ak47.cpp",
    location: "game/server/sdk/weapon_ak47.cpp",
    language: "cpp",
    description: "Source Engine rifle class featuring slow heavy cycles, higher recoil offsets modeled on traditional tactical shooter S-Curves, and high-impact physical spark bursts.",
    code: `// ============================================================================
// VALVE SDK - HEAVY AK-47 ASSAULT RIFLE S-CURVE CONTROLLER
// Original Engine Context: Source / predicted_weapon (C++)
// Features realistic tactical spray structures and higher recovery dampening
// ============================================================================

#include "cbase.h"
#include "basecombatweapon_shared.h"
#include "fx_sparks.h"

#define AK_FIRE_RATE           0.120f  // 120ms cycle time (slower, hard-hitting)
#define AK_ADS_COEF            0.55f   // 45% recoil reduction during aiming

// Stiff spring setup needing heavier recovery force
#define AK_STIFFNESS           110.0f
#define AK_DAMPING             18.0f

class CWeaponAK47 : public CBaseCombatWeapon
{
public:
    DECLARE_CLASS( CWeaponAK47, CBaseCombatWeapon );
    DECLARE_NETWORKCLASS();
    DECLARE_PREDICTABLE();

    CWeaponAK47();

    virtual void PrimaryAttack( void ) override;
    virtual void ItemPostFrame( void ) override;
    virtual void UpdateRecoilState( float dt );

private:
    float   m_flLastFireTime;
    int     m_iShotCounter;
    
    Vector  m_vecSpringPosition;
    Vector  m_vecSpringVelocity;
};

// S-Curve Tactical Spray Coordinate Table
static const Vector2D g_AK_SprayPattern[] = 
{
    Vector2D( 0.00f, 1.30f ),
    Vector2D( 0.08f, 2.20f ),
    Vector2D( -0.16f, 2.90f ),
    Vector2D( -0.45f, 3.50f ),
    Vector2D( -0.85f, 3.80f ),
    Vector2D( -1.15f, 4.20f ),
    Vector2D( -0.65f, 3.90f ),
    Vector2D( 0.40f, 4.10f ),
    Vector2D( 1.10f, 4.30f ),
    Vector2D( 1.40f, 4.10f )
};

CWeaponAK47::CWeaponAK47()
{
    m_flLastFireTime = 0.0f;
    m_iShotCounter = 0;
    m_vecSpringPosition.Init();
    m_vecSpringVelocity.Init();
}

void CWeaponAK47::ItemPostFrame( void )
{
    UpdateRecoilState( gpGlobals->frametime );
    BaseClass::ItemPostFrame();
}

void CWeaponAK47::PrimaryAttack( void )
{
    CBasePlayer *pPlayer = ToBasePlayer( GetOwner() );
    if ( !pPlayer )
        return;

    float flCurrentTime = gpGlobals->curtime;
    if ( flCurrentTime - m_flLastFireTime < AK_FIRE_RATE )
        return;

    m_flLastFireTime = flCurrentTime;

    int maxIndex = sizeof( g_AK_SprayPattern ) / sizeof( Vector2D );
    m_iShotCounter = MIN( m_iShotCounter + 1, maxIndex );

    WeaponSound( SINGLE );

    bool bIsADS = pPlayer->GetToggledADS();
    float flRecoilScale = bIsADS ? AK_ADS_COEF : 1.0f;

    Vector vecAiming;
    pPlayer->EyeVectors( &vecAiming );

    // Extract specific S-Curve Offset Coordinates
    Vector2D vecOffsets = g_AK_SprayPattern[m_iShotCounter - 1];
    
    // Accumulate recoil velocity force push
    m_vecSpringVelocity.x += vecOffsets.y * 5.2f * flRecoilScale;  // Heavy pitch force
    m_vecSpringVelocity.y += vecOffsets.x * 3.8f * flRecoilScale;  // Heavy yaw force

    Vector vecSrc = pPlayer->Weapon_ShootPosition();
    Vector vecEnd = vecSrc + ( vecAiming * 8192.0f );

    trace_t tr;
    UTIL_TraceLine( vecSrc, vecEnd, MASK_SHOT, pPlayer, COLLISION_GROUP_NONE, &tr );

    if ( tr.fraction < 1.0f )
    {
        // Emit brilliant amber tracer beam
        CBroadcastRecipientFilter filter;
        te->BeamPoints( filter, 0.0f, 
            &vecSrc, &tr.endpos, 
            PrecacheModel("sprites/laserbeam.vmt"), 
            0, 0, 1, 0.12f, 1.5f, 1.5f, 
            2, 0.15f, 255, 90, 0, 230 
        );

        // High particle impact flash sparks for heavy bullet impact
        g_pEffects->Sparks( tr.endpos, 4, 3, &tr.plane.normal );
    }

    // Direct structural camera punch swing
    QAngle punchDiff( -m_vecSpringPosition.x * 0.15f, m_vecSpringPosition.y * 0.15f, 0.0f );
    pPlayer->ViewPunch( punchDiff );
}

void CWeaponAK47::UpdateRecoilState( float dt )
{
    // Apply mass-spring physics calculation
    Vector vecForce = ( -m_vecSpringPosition * AK_STIFFNESS );
    Vector vecFriction = ( m_vecSpringVelocity * AK_DAMPING );
    
    Vector vecAcceleration = vecForce - vecFriction;

    m_vecSpringVelocity += vecAcceleration * dt;
    m_vecSpringPosition += m_vecSpringVelocity * dt;

    if ( gpGlobals->curtime - m_flLastFireTime > AK_FIRE_RATE * 1.5f )
    {
        m_iShotCounter = 0;
    }
}
`
  },
  {
    title: "4. Unified Source Physics Configuration (Engine Config Runner)",
    filename: "sdk_setup.cfg",
    location: "game/cfg/sdk_setup.cfg",
    language: "bash",
    description: "Physical parameters, friction limits, gravity factors and server commands configuration to adjust physical parameters in standard developer console config layout.",
    code: `// ============================================================================
// VALVE SOURCE ENGINE - KINETIC PHYSICAL SETUP
// CFG File to automatically calibrate server movement & recoil springs
// Place into: game/cfg/sdk_setup.cfg
// ============================================================================

echo "--------------------------------------------------------"
echo "Initializing Kinetic Shift Source Engine Physical Config..."
echo "--------------------------------------------------------"

// Standard Valve Physics Variables
sv_gravity 800                         // Common gravity factor (Hammer Units)
sv_friction 5.2                        // Surface friction clamp coefficient
sv_accelerate 140                      // Ground acceleration multiplier
sv_airaccelerate 150                   // High-strafe Air acceleration config (CS/Tf style)
sv_maxvelocity 3500                    // Ultimate speed safety cap

// Parkour Core Controls (Binding physical values to CGameMovement)
setinfo wallrun_max_fuel 2.8           // Continuous seconds allowed on walls
setinfo wallrun_speed 340.0            // Wall-running speed parallel tangent
setinfo wallrun_slip_decay 45.0        // Rate at which gravity pulls you down walls
setinfo wallrun_kick_bounce 45.0       // Tangent boost force applied on wall ejection

// CAR-SMG Precision parameters
setinfo car_fire_rate 0.095            // Smg cycle pace
setinfo car_recoil_stiffness 160.0     // Return spring coefficient
setinfo car_recoil_damping 26.0        // Camera stabilization return speed
setinfo car_ads_coefficient 0.55       // recoil multiplier under holding ADS (45% reduction)

// AK-47 Heavy performance factors
setinfo ak_fire_rate 0.120             // Heavy rifle cycle delay
setinfo ak_recoil_stiffness 110.0      // Heavy spring factor
setinfo ak_recoil_damping 18.0         // Restores heavy drift camera swings slower

// Developer Sandbox Commands
sv_cheats 1                            // Unlocks developer environment testing
developer 1                            // Print engine physics vectors directly to view HUD

bind "CTRL" "+crouch_slide"            // Keybind to initiate ground slide boosts
bind "C" "+crouch_slide"               // Alternative slide boost trigger key

echo "✔ SOURCE ENGINE CODES LOADED COMPLETED!"
echo "--------------------------------------------------------"
`
  }
];
