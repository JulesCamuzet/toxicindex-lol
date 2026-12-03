import './Footer.css';

export default function Footer() {
  return (
    <footer className="footer">
      <p>
        Based on a sample of public ranked games from all tiers. Signals are indirect (aggressive pings, surrenders, tilt
        queues, AFKs, ping spam, sold items): no chat data is used and no player is singled out.
      </p>
      <p className="footer__legal">
        Toxic Index isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone
        officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties
        are trademarks or registered trademarks of Riot Games, Inc.
      </p>
    </footer>
  );
}
