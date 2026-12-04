
import {BorderTrail} from '@/components/core/border-trail';

export default function Loading(){
  return (
    <main className="container skeleton-page" aria-busy="true">
      <div className="skeleton skeleton-heading"/>
      <div className="trail-surface">
        <BorderTrail size={100}/>
        <div className="skeleton skeleton-banner"/>
      </div>
      <div className="recent-grid">
        {Array.from({length:4},(_,i)=>(
          <div key={i} className="panel trail-surface">
            <BorderTrail size={65}/>
            <div className="skeleton skeleton-photo"/>
            <div className="skeleton skeleton-heading"/>
          </div>
        ))}
      </div>
    </main>
  );
}
