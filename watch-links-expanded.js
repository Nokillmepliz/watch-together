// New, independently verified official streaming offers; leave the existing user-maintained catalog unchanged.
import {watchLinks as existing,confirmedWatchLinks as existingConfirmed} from './watch-links.js?v=0.4.0';
import {newWatchLinks} from './catalog-added.js?v=0.4.0';
export const watchLinks=Object.assign({},existing,newWatchLinks);
export function confirmedWatchLinks(id){
  return Object.prototype.hasOwnProperty.call(newWatchLinks,id)
    ?newWatchLinks[id].filter(x=>x.playable===true)
    :existingConfirmed(id);
}
